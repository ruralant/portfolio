import { error } from "@sveltejs/kit";
import { ATPROTO_DID, ATPROTO_HANDLE, PUBLICATION_URI } from "#lib/atproto.js";
import type { EntryGenerator, RequestHandler } from "./$types";

// The account's identity: who hosts it and which key signs for it. https://atproto.com/specs/did
const didDocument = {
  "@context": ["https://www.w3.org/ns/did/v1", "https://w3id.org/security/multikey/v1"],
  id: ATPROTO_DID,
  alsoKnownAs: [`at://${ATPROTO_HANDLE}`],
  verificationMethod: [
    {
      id: `${ATPROTO_DID}#atproto`,
      type: "Multikey",
      controller: ATPROTO_DID,
      publicKeyMultibase: __ATPROTO_SIGNING_KEY__
    }
  ],
  service: [
    {
      id: "#atproto_pds",
      type: "AtprotoPersonalDataServer",
      serviceEndpoint: __ATPROTO_HOST__
    }
  ]
};

const files = new Map(
  __ATPROTO_SIGNING_KEY__
    ? [
        ["did.json", JSON.stringify(didDocument)],
        // Lets the account use the domain as its handle: https://atproto.com/specs/handle
        ["atproto-did", ATPROTO_DID],
        // Proves the blog's record belongs to this domain: https://standard.site/docs/verification/
        ["site.standard.publication", PUBLICATION_URI]
      ]
    : []
);

export const prerender = Boolean(__ATPROTO_SIGNING_KEY__);

export const entries: EntryGenerator = () => [...files.keys()].map((file) => ({ file }));

export const GET: RequestHandler = ({ params }) => {
  const body = files.get(params.file);
  if (!body) error(404, "Not found");
  const type = params.file.endsWith(".json") ? "application/json" : "text/plain";
  return new Response(body, { headers: { "Content-Type": type } });
};
