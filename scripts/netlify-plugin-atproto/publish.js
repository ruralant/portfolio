import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { isDeepStrictEqual } from "node:util";

/** @typedef {{ uri: string, value: Record<string, unknown> }} AtRecord */
/**
 * @typedef {{
 *   publication: AtRecord & { icon: string },
 *   documents: (AtRecord & { blueskyPost?: string })[]
 * }} Manifest
 */

const BASE32 = "abcdefghijklmnopqrstuvwxyz234567";

/** @param {string} uri */
const parseUri = (uri) => {
  const [repo, collection, rkey] = uri.slice("at://".length).split("/");
  return { repo, collection, rkey };
};

/**
 * The CID an account's server gives a blob, worked out here so an unchanged icon isn't uploaded again
 * @param {Buffer} bytes
 */
const blobCid = (bytes) => {
  const digest = createHash("sha256").update(bytes).digest();
  const bits = [0x01, 0x55, 0x12, 0x20, ...digest]
    .map((byte) => byte.toString(2).padStart(8, "0"))
    .join("");
  const groups = bits.match(/.{1,5}/g) ?? [];
  return `b${groups.map((group) => BASE32[parseInt(group.padEnd(5, "0"), 2)]).join("")}`;
};

/**
 * Makes the account's standard.site records match the ones the build describes in
 * api/atproto.json: writes new and changed ones, and deletes those of posts no longer published.
 * Records of any other publication on the same account are left alone.
 *
 * @param {string} buildDir
 * @param {string | undefined} password An app password, never the account's own
 * @param {typeof fetch} [request]
 * @returns {Promise<string>} What changed, for the deploy log
 */
export async function publish(buildDir, password, request = fetch) {
  const manifestFile = join(buildDir, "api/atproto.json");
  if (!existsSync(manifestFile)) return "AT Protocol: PUBLIC_ATPROTO_DID isn't set, skipping";
  if (!password) throw new Error("ATPROTO_APP_PASSWORD is missing");

  /** @type {Manifest} */
  const { publication, documents } = JSON.parse(readFileSync(manifestFile, "utf8"));
  if (documents.length === 0) throw new Error("The build has no posts, so nothing was changed");
  const did = parseUri(publication.uri).repo;

  /** @param {string} url @param {RequestInit} [init] */
  const json = async (url, init) => {
    const response = await request(url, init);
    if (response.ok) return response.json();
    throw new Error(
      `${new URL(url).pathname} answered ${response.status}: ${await response.text()}`
    );
  };

  const didDocument = await json(
    did.startsWith("did:web:")
      ? `https://${did.slice("did:web:".length)}/.well-known/did.json`
      : `https://plc.directory/${did}`
  );
  /** @type {string | undefined} */
  const server = didDocument.service?.find((/** @type {{ id: string }} */ { id }) =>
    id.endsWith("#atproto_pds")
  )?.serviceEndpoint;
  if (!server) throw new Error(`${did} has no data server`);

  /** @param {string} method @param {Record<string, string>} params */
  const query = (method, params) => json(`${server}/xrpc/${method}?${new URLSearchParams(params)}`);

  /** @param {string} method @param {unknown} body @param {string} [token] */
  const call = (method, body, token) =>
    json(`${server}/xrpc/${method}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(token && { Authorization: `Bearer ${token}` })
      },
      body: JSON.stringify(body)
    });

  /** @param {string} collection @returns {Promise<AtRecord[]>} */
  const list = async (collection) => {
    const records = [];
    let cursor = "";
    do {
      const page = await query("com.atproto.repo.listRecords", {
        repo: did,
        collection,
        limit: "100",
        ...(cursor && { cursor })
      });
      records.push(...page.records);
      cursor = page.cursor ?? "";
    } while (cursor);
    return records;
  };

  const session = await call("com.atproto.server.createSession", { identifier: did, password });
  /** @param {string} method @param {unknown} body */
  const write = (method, body) => call(method, body, session.accessJwt);
  /** @param {AtRecord} record */
  const put = ({ uri, value }) =>
    write("com.atproto.repo.putRecord", { ...parseUri(uri), record: value });

  const livePublication = (await list("site.standard.publication")).find(
    ({ uri }) => uri === publication.uri
  );
  const liveDocuments = (await list("site.standard.document")).filter(
    ({ value }) => value.site === publication.uri
  );

  // Every lookup that can fail comes before the first write
  const wanted = await Promise.all(
    documents.map(async ({ uri, blueskyPost, value }) => {
      if (!blueskyPost) return { uri, value };
      const { cid } = await query("com.atproto.repo.getRecord", parseUri(blueskyPost));
      return { uri, value: { ...value, bskyPostRef: { uri: blueskyPost, cid } } };
    })
  );

  const icon = readFileSync(join(buildDir, publication.icon));
  const liveIcon = /** @type {{ ref?: { $link?: string } } | undefined} */ (
    livePublication?.value.icon
  );
  const iconBlob =
    liveIcon?.ref?.$link === blobCid(icon)
      ? liveIcon
      : (
          await json(`${server}/xrpc/com.atproto.repo.uploadBlob`, {
            method: "POST",
            headers: { "Content-Type": "image/png", Authorization: `Bearer ${session.accessJwt}` },
            body: icon
          })
        ).blob;

  const publicationValue = { ...publication.value, icon: iconBlob };
  if (!isDeepStrictEqual(livePublication?.value, publicationValue)) {
    await put({ uri: publication.uri, value: publicationValue });
  }

  const live = new Map(liveDocuments.map(({ uri, value }) => [uri, value]));
  const changed = wanted.filter(({ uri, value }) => !isDeepStrictEqual(live.get(uri), value));
  for (const record of changed) await put(record);

  const wantedUris = new Set(wanted.map(({ uri }) => uri));
  const removed = liveDocuments.filter(({ uri }) => !wantedUris.has(uri));
  for (const { uri } of removed) await write("com.atproto.repo.deleteRecord", parseUri(uri));

  return `AT Protocol: ${changed.length} posts written, ${removed.length} removed, ${wanted.length} published`;
}
