import { mdsvex } from "mdsvex";
import mdsvexConfig from "./mdsvex.config.js";
import adapter from "@sveltejs/adapter-netlify";
import { vitePreprocess } from "@sveltejs/vite-plugin-svelte";
import { sveltekit } from "@sveltejs/kit/vite";
import { enhancedImages } from "@sveltejs/enhanced-img";
import tailwindcss from "@tailwindcss/vite";
import { readFileSync } from "node:fs";
import { defineConfig, loadEnv } from "vite";
import { blogPosts } from "./scripts/vite-plugin-blog-posts.js";

const pkg = JSON.parse(readFileSync(new URL("./package.json", import.meta.url), "utf8"));

export default defineConfig(({ mode }) => {
  const { PUBLIC_TURNSTILE_SITE_KEY, PUBLIC_ATPROTO_DID } = loadEnv(mode, process.cwd(), "PUBLIC_");

  // Without the key the contact form falls back to Cloudflare's "testing only" widget.
  if (process.env.CONTEXT === "production" && !PUBLIC_TURNSTILE_SITE_KEY) {
    throw new Error(
      "PUBLIC_TURNSTILE_SITE_KEY is missing. Add it to Netlify's environment variables with the Builds scope."
    );
  }

  if (PUBLIC_ATPROTO_DID && !/^did:(plc:[a-z2-7]{24}|web:[a-z0-9.-]+)$/.test(PUBLIC_ATPROTO_DID)) {
    throw new Error("PUBLIC_ATPROTO_DID must be a DID such as did:plc:…, not a handle.");
  }

  return {
    plugins: [
      tailwindcss(),
      enhancedImages(),
      mdsvex(mdsvexConfig),
      blogPosts(),
      sveltekit({
        preprocess: [vitePreprocess()],
        adapter: adapter(),
        prerender: {
          crawl: true,
          entries: ["*"],
          // The crawler can't parse the at:// links that name a post's AT Protocol record
          handleInvalidUrl: ({ href, message }) => {
            if (!href.startsWith("at://")) throw new Error(message);
          }
        }
      })
    ],
    define: {
      __APP_VERSION__: JSON.stringify(pkg.version),
      __TURNSTILE_SITE_KEY__: JSON.stringify(PUBLIC_TURNSTILE_SITE_KEY ?? ""),
      __ATPROTO_DID__: JSON.stringify(PUBLIC_ATPROTO_DID ?? "")
    },
    build: {
      modulePreload: false
    }
  };
});
