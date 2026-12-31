import { mdsvex } from "mdsvex";
import mdsvexConfig from "./mdsvex.config.js";
import adapter from "@sveltejs/adapter-netlify";
import { vitePreprocess } from "@sveltejs/vite-plugin-svelte";
import { sveltekit } from "@sveltejs/kit/vite";
import { enhancedImages } from "@sveltejs/enhanced-img";
import tailwindcss from "@tailwindcss/vite";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { defineConfig, loadEnv } from "vite";
import { blogPosts } from "./scripts/vite-plugin-blog-posts.js";

const pkg = JSON.parse(readFileSync(new URL("./package.json", import.meta.url), "utf8"));

const lastUpdated = execFileSync("git", ["log", "-1", "--format=%cs"], { encoding: "utf8" }).trim();

export default defineConfig(({ mode }) => {
  const { PUBLIC_TURNSTILE_SITE_KEY, PUBLIC_ATPROTO_SIGNING_KEY, PUBLIC_ATPROTO_HOST } = loadEnv(
    mode,
    process.cwd(),
    "PUBLIC_"
  );

  // Without the key the contact form falls back to Cloudflare's "testing only" widget.
  if (process.env.CONTEXT === "production" && !PUBLIC_TURNSTILE_SITE_KEY) {
    throw new Error(
      "PUBLIC_TURNSTILE_SITE_KEY is missing. Add it to Netlify's environment variables with the Builds scope."
    );
  }

  if (PUBLIC_ATPROTO_SIGNING_KEY || PUBLIC_ATPROTO_HOST) {
    // Public keys start with zDn or zQ3s; a private key pasted by mistake must not be published
    if (!/^z(Dn|Q3s)[1-9A-HJ-NP-Za-km-z]{45,46}$/.test(PUBLIC_ATPROTO_SIGNING_KEY ?? "")) {
      throw new Error("PUBLIC_ATPROTO_SIGNING_KEY must be a public key starting with zDn or zQ3s.");
    }
    if (!/^https:\/\/[a-z0-9.-]+$/.test(PUBLIC_ATPROTO_HOST ?? "")) {
      throw new Error("PUBLIC_ATPROTO_HOST must be an address such as https://example.com.");
    }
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
      __LAST_UPDATED__: JSON.stringify(lastUpdated),
      __TURNSTILE_SITE_KEY__: JSON.stringify(PUBLIC_TURNSTILE_SITE_KEY ?? ""),
      __ATPROTO_SIGNING_KEY__: JSON.stringify(PUBLIC_ATPROTO_SIGNING_KEY ?? ""),
      __ATPROTO_HOST__: JSON.stringify(PUBLIC_ATPROTO_HOST ?? "")
    },
    build: {
      modulePreload: false
    }
  };
});
