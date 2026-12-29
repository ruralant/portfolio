import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test } from "@playwright/test";
import { publish } from "../scripts/netlify-plugin-atproto/publish.js";
import { readReplies, type Thread } from "../src/lib/bluesky";

const DID = "did:web:www.antoniorossi.net";
const BUILD = fileURLToPath(new URL("../build/", import.meta.url));

interface AtRecord {
  uri: string;
  value: Record<string, unknown>;
}

interface Manifest {
  publication: AtRecord & { icon: string };
  documents: (AtRecord & { blueskyPost?: string })[];
}

const readManifest = (): Manifest =>
  JSON.parse(readFileSync(join(BUILD, "api/atproto.json"), "utf8"));

test.describe("AT Protocol records", () => {
  test("should link the domain to the account and to the publication", () => {
    const wellKnown = (file: string) => readFileSync(join(BUILD, ".well-known", file), "utf8");
    expect(wellKnown("atproto-did")).toBe(DID);
    expect(wellKnown("site.standard.publication")).toBe(readManifest().publication.uri);
  });

  // This file is the account's identity, so a mistake in it takes the account offline
  test("should describe the account in its DID document", async ({ request }) => {
    const response = await request.get("/.well-known/did.json", { maxRedirects: 0 });
    expect(response.headers()["content-type"]).toMatch(/^application\/json/);
    const did = await response.json();
    expect(did.id).toBe(DID);
    expect(did.alsoKnownAs).toEqual(["at://antoniorossi.net"]);
    // The key and host set in playwright.config.ts
    expect(did.verificationMethod).toEqual([
      {
        id: `${DID}#atproto`,
        type: "Multikey",
        controller: DID,
        publicKeyMultibase: "zDnaendgESfFX8cCUtersmjGFEAMdVN6S1Nq2RhUgbFYk7J1d"
      }
    ]);
    expect(did.service).toEqual([
      {
        id: "#atproto_pds",
        type: "AtprotoPersonalDataServer",
        serviceEndpoint: "https://pds.test"
      }
    ]);
  });

  // Readers drop a record whose page doesn't name it back
  test("should name each published post's own record on its page", async ({ request }) => {
    const { publication, documents } = readManifest();
    const feed = await (await request.get("/rss.xml")).text();
    expect(documents).toHaveLength(feed.match(/<item>/g)?.length ?? 0);
    expect(new Set(documents.map(({ uri }) => uri)).size).toBe(documents.length);

    for (const { uri, value } of documents) {
      expect(uri).toMatch(
        new RegExp(`^at://${DID}/site\\.standard\\.document/[2-7a-j][2-7a-z]{12}$`)
      );
      expect(value.site).toBe(publication.uri);
      const html = await (await request.get(value.path as string)).text();
      const links = Array.from(
        html.matchAll(/<link rel="site\.standard\.document" href="([^"]*)"/g),
        ([, href]) => href
      );
      expect(links, `${value.path} names its record`).toEqual([uri]);
    }
  });
});

/** An account's data server, kept in memory */
const fakeServer = (records: Map<string, Record<string, unknown>>) => {
  const writes: string[] = [];
  const key = (body: { repo: string; collection: string; rkey: string }) =>
    `at://${body.repo}/${body.collection}/${body.rkey}`;

  const request = (async (input: string, init?: RequestInit) => {
    const url = new URL(input);
    expect(url.host).toBe("pds.test");
    const method = url.pathname.replace("/xrpc/com.atproto.", "");
    const query = Object.fromEntries(url.searchParams);
    const json = () => JSON.parse(init?.body as string);

    if (method === "server.createSession") return Response.json({ accessJwt: "token" });
    if (method === "repo.getRecord") {
      const uri = key(query as Parameters<typeof key>[0]);
      if (!records.has(uri)) return new Response("RecordNotFound", { status: 400 });
      return Response.json({ uri, cid: "cid-of-post", value: records.get(uri) });
    }
    if (method === "repo.listRecords") {
      const all = [...records]
        .filter(([uri]) => uri.includes(`/${query.collection}/`))
        .map(([uri, value]) => ({ uri, value }));
      // Small pages, so the cursor gets used
      const start = Number(query.cursor ?? 0);
      const cursor = start + 5 < all.length ? String(start + 5) : undefined;
      return Response.json({ records: all.slice(start, start + 5), cursor });
    }

    expect(new Headers(init?.headers).get("Authorization")).toBe("Bearer token");
    writes.push(method);
    if (method === "repo.uploadBlob") {
      return Response.json({ blob: { $type: "blob", ref: { $link: ICON_CID } } });
    }
    if (method === "repo.putRecord") records.set(key(json()), json().record);
    else if (method === "repo.deleteRecord") records.delete(key(json()));
    else return new Response("Unknown method", { status: 501 });
    return Response.json({});
  }) as typeof fetch;

  return { request, writes };
};

// The CID (v1, raw, SHA-256) of the text "icon", worked out separately from publish()
const ICON_CID = "bafkreigc2s2enjcm4vh2xdqbcuhcjxje6pmfbr6bjxh6gh3dee2b3wdioq";

test.describe("Publishing to AT Protocol", () => {
  let build: string;
  const publicationUri = `at://${DID}/site.standard.publication/3mbbbntqk2222`;
  const documentUri = (n: number) => `at://${DID}/site.standard.document/322222222222${n}`;
  const blueskyPost = `at://${DID}/app.bsky.feed.post/3222222222222`;

  const writeManifest = (count: number, post?: string) => {
    const manifest: Manifest = {
      publication: { uri: publicationUri, icon: "icon.png", value: { name: "Blog" } },
      documents: Array.from({ length: count }, (_, n) => ({
        uri: documentUri(n),
        ...(n === 0 && post && { blueskyPost: post }),
        value: { site: publicationUri, title: `Post ${n}` }
      }))
    };
    writeFileSync(join(build, "api/atproto.json"), JSON.stringify(manifest));
  };

  test.beforeEach(() => {
    build = mkdtempSync(join(tmpdir(), "atproto-"));
    mkdirSync(join(build, "api"));
    writeFileSync(join(build, "icon.png"), "icon");
    mkdirSync(join(build, ".well-known"));
    writeFileSync(
      join(build, ".well-known/did.json"),
      JSON.stringify({ service: [{ id: "#atproto_pds", serviceEndpoint: "https://pds.test" }] })
    );
  });
  test.afterEach(() => rmSync(build, { recursive: true }));

  test("should do nothing until an account is set", async () => {
    const { request, writes } = fakeServer(new Map());
    expect(await publish(build, "password", request)).toContain("skipping");
    expect(writes).toEqual([]);
  });

  test("should write only what changed, and remove only its own records", async () => {
    const other = `at://${DID}/site.standard.document/3777777777777`;
    const records = new Map<string, Record<string, unknown>>([[other, { site: "https://else" }]]);
    const { request, writes } = fakeServer(records);

    writeManifest(7);
    await publish(build, "password", request);
    expect(records.size).toBe(9);

    writes.length = 0;
    await publish(build, "password", request);
    expect(writes).toEqual([]);

    writeManifest(6);
    await publish(build, "password", request);
    expect(writes).toEqual(["repo.deleteRecord"]);
    expect(records.has(documentUri(6))).toBe(false);
    expect(records.has(other)).toBe(true);
  });

  test("should tie a post's record to its Bluesky post", async () => {
    const records = new Map<string, Record<string, unknown>>([[blueskyPost, {}]]);
    writeManifest(2, blueskyPost);
    await publish(build, "password", fakeServer(records).request);
    expect(records.get(documentUri(0))?.bskyPostRef).toEqual({
      uri: blueskyPost,
      cid: "cid-of-post"
    });
    expect(records.get(documentUri(1))).not.toHaveProperty("bskyPostRef");
  });

  test("should change nothing when it can't finish", async () => {
    const { request, writes } = fakeServer(new Map());
    writeManifest(2);
    await expect(publish(build, undefined, request)).rejects.toThrow("ATPROTO_APP_PASSWORD");
    writeManifest(0);
    await expect(publish(build, "password", request)).rejects.toThrow("no posts");
    writeManifest(2, blueskyPost);
    await expect(publish(build, "password", request)).rejects.toThrow("RecordNotFound");
    expect(writes).toEqual([]);
  });
});

const reply = (key: string, createdAt: string, extra: Partial<Thread["post"]> = {}): Thread => ({
  post: {
    uri: `at://${DID}/app.bsky.feed.post/${key}`,
    author: { did: DID, handle: `${key}.test` },
    record: { text: `Text of ${key}`, createdAt },
    ...extra
  }
});

const THREAD: Thread = {
  ...reply("root", "2026-01-01", {
    threadgate: { record: { hiddenReplies: [`at://${DID}/app.bsky.feed.post/hidden`] } }
  }),
  replies: [
    reply("late", "2026-01-03"),
    { ...reply("early", "2026-01-02"), replies: [reply("answer", "2026-01-04")] },
    { ...reply("hidden", "2026-01-02"), replies: [reply("answer-to-hidden", "2026-01-02")] },
    reply("labelled", "2026-01-02", { labels: [{ val: "spam" }] }),
    reply("signed-in-only", "2026-01-02", {
      author: { did: DID, handle: "a.test", labels: [{ val: "!no-unauthenticated" }] }
    }),
    {}
  ]
};

test.describe("Bluesky replies", () => {
  test("should keep order and answers, and leave out hidden or labelled replies", () => {
    const replies = readReplies(THREAD);
    expect(replies.map(({ text }) => text)).toEqual(["Text of early", "Text of late"]);
    expect(replies[0].replies.map(({ text }) => text)).toEqual(["Text of answer"]);
    expect(replies[0].url).toBe(`https://bsky.app/profile/${DID}/post/early`);
  });

  test("should ask Bluesky for replies only when the reader does", async ({ page }) => {
    const manifest = join(BUILD, "api/atproto.json");
    const post = existsSync(manifest) && readManifest().documents.find((doc) => doc.blueskyPost);
    test.skip(!post, "no post has a blueskyPost yet");
    if (!post) return;

    let requests = 0;
    let fail = true;
    await page.route("https://public.api.bsky.app/**", (route) => {
      requests++;
      return fail ? route.abort() : route.fulfill({ json: { thread: THREAD } });
    });

    await page.goto(post.value.path as string, { waitUntil: "networkidle" });
    const section = page.getByRole("region", { name: "Replies on Bluesky" });
    const button = section.getByRole("button", { name: "Show replies" });
    await expect(button).toBeVisible();
    expect(requests).toBe(0);

    await button.click();
    await expect(section.getByRole("status")).toContainText("didn’t send the replies");

    fail = false;
    await button.click();
    await expect(section.getByText("Text of answer")).toBeVisible();
    await expect(section.getByRole("listitem")).toHaveCount(3);
    await expect(section.getByRole("heading")).toBeFocused();
    await expect(button).toBeHidden();
  });
});
