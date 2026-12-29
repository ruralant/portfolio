import { error } from "@sveltejs/kit";
import { ATPROTO_DID, PUBLICATION_URI } from "#lib/atproto.js";
import type { EntryGenerator, RequestHandler } from "./$types";

const files = new Map(
  ATPROTO_DID
    ? [
        // Lets the account use the domain as its handle: https://atproto.com/specs/handle
        ["atproto-did", ATPROTO_DID],
        // Proves the blog's record belongs to this domain: https://standard.site/docs/verification/
        ["site.standard.publication", PUBLICATION_URI]
      ]
    : []
);

export const prerender = Boolean(ATPROTO_DID);

export const entries: EntryGenerator = () => [...files.keys()].map((file) => ({ file }));

export const GET: RequestHandler = ({ params }) => {
  const body = files.get(params.file);
  if (!body) error(404, "Not found");
  return new Response(body, { headers: { "Content-Type": "text/plain" } });
};
