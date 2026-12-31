# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

Personal portfolio + blog (antoniorossi.net). SvelteKit site deployed to Netlify with `adapter-netlify`. **Every page is prerendered at build time** (see Rendering); the only server code left in the Netlify function is the contact form endpoint.

## Stack

- SvelteKit 3 + **Svelte 5 (runes mode)** — `$props()`, `$state()`, `$derived()`, `$effect()`, `$bindable()`; render children with `{@render children?.()}`. Do **not** use legacy `export let`, `<slot>`, or `$:` reactive statements.
- **Tailwind CSS v4** — CSS-first config, **no `tailwind.config.js`** (all theme lives in `src/tailwind.css`).
- **mdsvex 1.x** for markdown content (a Vite plugin, configured in `mdsvex.config.js`). Documents are written in its own dialect, PFM, not CommonMark (see Content).
- **TypeScript** — source is `.ts` + `<script lang="ts">`; `tsconfig` is `strict` with `checkJs` for remaining `.js` config files. Type component props with a TS `interface Props` and annotate `$props()` (`let { ... }: Props = $props()`); type route `load`/`+server` handlers with the generated `./$types` (`PageServerLoad`, `LayoutServerLoad`, `PageLoad`, `RequestHandler`, `EntryGenerator`). `tsconfig.json` extends the generated `$app/tsconfig`. Shared app types live in `src/lib/types.ts`; ambient declarations (`*.md`, enhanced images, `window.turnstile`) live in `src/app.d.ts`, except `virtual:blog-posts`, which needs a file with no imports (`src/virtual-modules.d.ts`).
- Vite 8, Node 24 (`.nvmrc`, `engines`), `adapter-netlify`. There is **no `svelte.config.js`**: the adapter, preprocessors and `prerender` options are passed to `sveltekit({...})` in `vite.config.js`. `mdsvex()` sits beside it in `plugins` and registers the markdown extensions with SvelteKit itself.
- **pnpm** is the package manager (`packageManager` in `package.json`). CI and Netlify install from `pnpm-lock.yaml` with a frozen lockfile, so add or update dependencies with `pnpm`, never `npm install`.

## Commands

- `npm run dev` (add `-- --open` to open a browser) — dev server
- `npm run build` / `npm run preview` (preview serves on `:4173`)
- `npm run check` — svelte-check, **fails on warnings** (keep it clean). No CI job or active git hook runs it (`.husky/_pre-push` is not a hook name husky v9 runs), so run it yourself.
- `npm run lint` — prettier check + eslint. Also not run in CI.
- `npm run format` — prettier write
- `npx playwright test` — E2E tests (no npm script; auto-runs `build && preview`, but reuses anything already listening on `:4173`, so stop a running preview first or it tests a stale build). Single file: `npx playwright test tests/home.test.ts`. Specs live in `tests/`. This is the only thing CI runs (`.github/workflows/playwright.yml`). If your local `.env` holds the real `PUBLIC_TURNSTILE_SITE_KEY`, the contact "send a message" test fails on localhost; run with `PUBLIC_TURNSTILE_SITE_KEY=1x00000000000000000000AA npx playwright test` to match CI.

## Rendering

- `export const prerender = true` in `src/routes/+layout.server.ts` prerenders every page. The adapter's function (`path: ["/*"]`, `preferStatic: true`) now only contains `api/contact`, so a page URL that wasn't built returns 404 in production, even though `npm run preview` would still render it on request.
- SvelteKit finds pages by crawling links from `prerender.entries: ["*"]`. Dynamic routes also list their params with an `entries` export in their `+page.server.ts` (`blog/[slug]`, `blog/tags/[tag]`, `now/[slug]`). A new dynamic route with neither `entries` nor a crawlable link fails the build.
- **Loaders run on the server.** Every `load` lives in a `+page.server.ts` or `+layout.server.ts`, so data code such as `getPosts()` never ships to the browser, and client-side navigation reads the prerendered `__data.json` files. The exceptions are `blog/[slug]/+page.ts`, `now/+page.ts` and `now/[slug]/+page.ts`: they return one markdown component, which a server load can't serialize, and import only that file. The colophon, built from a single markdown file, imports it in `+page.svelte` instead of using a loader.
- Unpublished posts are built only when a built page links to them; any other draft URL returns 404. `blog/[slug]/+page.ts` loads posts through `virtual:blog-posts` (`scripts/vite-plugin-blog-posts.js`), a map that in a build holds only published posts and the drafts a shipped page links to, so other drafts never reach the browser's JavaScript; `vite dev` holds every post. Never import a post by a variable path (``import(`…/${slug}.md`)``): Vite would bundle the whole folder, drafts included. An unknown slug is a 404, so a link to a draft the map leaves out fails the build. `tests/drafts.test.ts` fails if an unlinked draft's title appears in `build/_app`. A draft shows its tags as plain text, since a link would make the build write a tag page listing no published posts.
- `handleHttpError` is left at its default, so a broken internal link or a page that throws fails the build.
- Endpoints don't inherit the layout's `prerender`, so `rss.xml`, `sitemap.xml`, `api/posts.json`, `api/tags.json` and `api/tags/[tag].json` each export it, the last with its own `entries`. A server loader's `fetch` doesn't write the endpoint's response to disk, so an endpoint that doesn't opt in lands in the Netlify function. Endpoints sharing a path prefix need a file extension (`tags.json` beside `tags/`), or the build fails on a file/directory clash.
- Keep `export const prerender = false` in `src/routes/api/contact/+server.ts`. SvelteKit refuses to prerender a `+server` file with a `POST` handler.
- `tests/prerender.test.ts` fails if any page, published post or tag page is rendered on request instead of served as a static file, if any page imports `/_app/env.js`, if the JSON API or `sitemap.xml` stops being written to `build/`, or if the sitemap misses a page or published post or lists a URL that isn't a static page.

## Project values (these drive most decisions)

- **Energy efficiency / green software** is a stated core value. Images: use `<enhanced:img>` (or the `Image.svelte` wrapper) via `@sveltejs/enhanced-img`; set `quality=50`, prefer AVIF→WebP→JPEG, always `loading="lazy"` + `decoding="async"` + explicit `width`/`height`. Minimize JS, keep every page prerendered (see Rendering), avoid unnecessary deps.
- **Keep the external stylesheet and don't preload fonts**, even though Lighthouse's unscored "Network dependency tree" insight stays red: it flags any critical request chained off the HTML, so the stylesheet alone trips it. Turning it green needs the CSS inlined (`kit.inlineStyleThreshold`) plus font preloads, which adds ~9.5 KB brotli to every HTML page in place of a 9.6 KB stylesheet that is cached after the first visit. Preloading fonts alone saves no bytes and slowed first paint by 90–165 ms in throttled tests (September 2026).
- **Links preload as late as they can.** `app.html` sets `data-sveltekit-preload-data="tap"`, so a page is fetched on press or touch; `Header` raises that to `hover`, since its few links are likely clicks. Don't put `hover` on the body: moving the mouse down the post list would download articles nobody opens. The mobile menu's `data-sveltekit-preload-code="viewport"` loads its pages' code (~11 KB) when the menu opens; don't copy it to the always-visible header links, where every visit would pay for it. `tests/preload.test.ts` checks all three.
- **Accessibility is required** — descriptive `alt` on images, `width`/`height` to prevent layout shift, `aria-label` on icon buttons, semantic HTML (`<nav>`/`<main>`/`<footer>`, proper heading order), keyboard navigation.
- **Never publish an email address** in pages, posts or feeds; link to `/contact` instead. `tests/no-email-address.test.ts` fails if `mailto:` or `@antoniorossi.net` appears in any HTML, XML, JSON or text file in `build/`.

## Conventions

- **Commits: Conventional Commits** (`feat:`, `fix:`, `chore:`, …) — enforced by commitlint + husky `commit-msg`; non-conforming messages are rejected.
- Prettier (`.prettierrc`): 2-space indent, **double quotes** (JS and HTML attrs), **no trailing commas**, printWidth 100, automatic Tailwind class sorting. The husky `pre-commit` hook runs `prettier:check` and rejects unformatted files, so run `npm run format` before committing. `.prettierignore` leaves out `src/blog`, `src/now` and `src/colophon`: Prettier's markdown parser would rewrite PFM's `*strong*` as `_emphasis_`.
- **Tailwind-first.** Reach for a scoped `<style>` block only for `@keyframes`, complex grid, or hover states that need a `:global(.dark)` wrapper.
- Type component props with a TS `interface Props` block above `let { ... }: Props = $props()`. Use `import type` for type-only imports (`verbatimModuleSyntax` is on).
- Import order: external deps → `#lib/*` → relative. `#lib/*` → `src/lib/*` is a Node subpath import declared in `package.json` `imports` (the only custom alias); write the extension (`#lib/utils.js` for `utils.ts`, `#lib/components/Tag.svelte`).
- **Never nest links.** Post rows (`PostListItem.svelte`) make the title the only row link and stretch it over the card with `after:absolute after:inset-0`; the `Tag` links inside sit above it. Internal `href`s go through `resolve()` from `$app/paths` (enforced by eslint).
- No code comments unless the _why_ is non-obvious.

## Where things live

**Rule:** `#lib` holds only shared/cross-page code. A component used by exactly one page lives next to that page's route (non-`+` files in a route folder aren't routes).

- `src/routes/` — file-based pages + `+server.ts` API (`api/posts.json`, `api/tags.json`, `api/tags/[tag].json`, `api/contact`, `rss.xml`, `sitemap.xml`). Page-only components colocate here: `Hero`/`SolarpunkHouse`/`Articles`/`NowSummary`/`Contacts` (home) at the root, `about/Skill.svelte`, `career/{Company,Timeline}.svelte`, `contact/{ContactForm,Turnstile}.svelte`.
- `rss.xml` links `static/rss.css` through a `text/css` `xml-stylesheet`, so the feed opens in a browser as a styled page. Not XSLT: Chrome removed it in November 2026. CSS can't add links, so the feed carries a few XHTML elements (`h:p`, `h:a`) that feed readers skip; keep them on the page only. Keep the feed served as `application/xml` (Netlify) or `text/xml` (preview): browsers show an `application/rss+xml` feed as raw text and ignore its stylesheet. Dates are RFC 822 (`pubDate`), which RSS 2.0 requires.
- `+error.svelte` is the 404 page (and any other error): `PageHeader` beside a typographic status-code square, like the About page's AR monogram. Production renders it from the Netlify function, since unknown URLs aren't prerendered.
- `scripts/solarpunk-house.js` — draws the home page illustration. It models the island in 3D, projects it from a fixed camera and writes `src/routes/solarpunk.svg` plus the `layout` block between the `// generated` markers in `SolarpunkHouse.svelte`; never hand-edit either. Run `node scripts/solarpunk-house.js` after changing it. The SVG holds both palettes: the component loads it twice, the second time as `solarpunk.svg#night`, which makes the file's wrapping group `:target` and switches it to the night colours, so both themes cost one cached download. The moving parts (rotor, clouds, stars, fireflies, bees, water) are HTML layers in the component that animate only `transform`/`opacity`.
- `src/lib/components/` — shared cross-page components: `Header` (inline nav from `md2`, a full-screen `popover` menu below it; `afterNavigate` closes it), `Footer`, `Image`, `Logo` (the wordmark link), `NavItem`, `PageHeader` (eyebrow + serif `h1` + optional lede, used by every non-article page), `PostListItem` (one row in the home, blog and tag lists), `SocialMeta` (Open Graph tags; every page and mdsvex template renders one, and pages without their own image share `static/og-image.png`, posts use their cover; `tests/social-meta.test.ts` checks every sitemap page), `Longform` (the shared article layout behind the three mdsvex templates), `Tag` (plain text sized by its list, usually a `dot-list`; a link when given `url`, otherwise a muted `<span>`), plus `icons/`
- `__LAST_UPDATED__` (from `vite.config.js`) — the date of the commit being built, shown in the footer. It needs the git history, so a build outside a checkout fails.
- `src/lib/navigation.ts` — the header, mobile menu and footer links, in one list
- `src/lib/layouts/` — mdsvex templates (`Post.svelte`, `Now.svelte`, `Colophon.svelte`)
- `src/lib/blog/posts.ts` — canonical post loader (`getPosts()`) plus `getTags()`, used by the API endpoints, RSS, the blog list loader and prerender `entries`
- `scripts/vite-plugin-blog-posts.js` — the Vite plugin behind `virtual:blog-posts` (see Rendering).
- `src/lib/now/updates.ts` — `getNowUpdates()`: every now page entry, newest first, with `slug` taken from the filename
- `src/blog/*.md` — blog posts (see Content)
- `src/now/*.md` — now page updates (see Content); `src/colophon/colophon.md` — colophon content
- `src/lib/data/companies.json` — career / CV data
- `src/lib/utils.ts` — date / experience helpers
- `src/lib/stores/` — theme: `store.ts` holds a localStorage-backed writable factory (module-private `createWritableStore`; only the `theme` store is exported — follow that pattern for new persisted stores) and `theme.ts` has `toggleTheme`. The store starts in **dark** mode, but a first visit follows the OS `prefers-color-scheme`; after that the choice persists in localStorage.
- `src/tailwind.css` — all Tailwind theme configuration
- `scripts/netlify-plugin-atproto/` — publishes the blog's records after a production deploy (see AT Protocol).
- `static/admin/` — Sveltia CMS, served at `/admin`. `config.yml` mirrors the blog frontmatter contract below, so change both together.

## Tailwind theme (`src/tailwind.css`) — non-default, read before styling

- **Breakpoints are custom** (TW defaults cleared): `sm 375 · md 550 · md2 600 · md3 800 · lg 1000 · xl 1385 · xl2 3000`. Never assume stock Tailwind breakpoints.
- **Colours are theme tokens**: `paper` (background), `surface`, `ink` (text), `ink-soft` (body copy), `muted` (meta), `line` / `line-strong` (hairlines), `field` (form borders, kept at 3:1 contrast) and a single `accent` (fountain-pen blue-black, `#34507f`; it was terracotta until December 2026, a common AI-generated look, so avoid cream-and-clay palettes). The `.dark` block in `@layer base` redefines every one, so write `bg-paper text-muted`, not `dark:` pairs. A bare `border` draws a `line` hairline. Use hairlines, not shadows.
- Fonts: `font-serif` (Instrument Serif, regular + italic, for titles and headings; it has a single weight, so never `font-medium`/`font-bold` it) and `font-sans` (Geist variable 400–600, the default). Each has a metric-matched local fallback `@font-face`. The serif subsets have no arrow glyphs, so put `→ ← ↗` in sans text.
- Custom utilities: `eyebrow` (small italic serif label above titles and on metadata), `link` (inline text link with an accent underline), `btn` (the slim ink button for primary actions), `dot-list` (an inline `<ul>` whose items are separated by a middle dot). `max-w-content` is the shared page width.
- Corners are `rounded` (4px) everywhere: buttons, fields, images and code blocks. No pills.
- Home sections (`Articles`, `NowSummary`, `Contacts`) share one layout from `lg`: a serif label in a 13rem left column, content on the right, a hairline above. `NowSummary` shows every bullet under each `##` heading of the newest now update, read by `getNowSummary()` in `src/lib/now/updates.ts`.
- Code blocks use the theme tokens, not a dark editor theme: `surface` background, `accent` for keywords and attribute names, `code-string` (olive) for strings, `muted` for punctuation and comments.
- Long-form colours come from the typography plugin's `--tw-prose-*` variables, pointed at the tokens in `tailwind.css`, so use plain `prose` (no `prose-invert`, no `prose-a:` colour classes).
- Dark mode = `.dark` class variant (`dark:` prefix), needed only for the few things tokens can't express (the theme icons, `SolarpunkHouse`).

## Content (mdsvex)

- **Blog:** add a `.md` to `src/blog/`. Required frontmatter: `title, slug, subtitle, category, tags: [..], published: true, date: YYYY-MM-DD, template: development`. The filename must equal `slug`, and any value containing `: ` must be quoted, or the frontmatter fails to parse and the post silently drops out of every listing.
- **Now:** each update is a `.md` in `src/now/` named after its creation date (`2026-04-29.md`), with frontmatter `title, subtitle, date: YYYY-MM-DD, template: now`. The newest `date` is rendered at `/now`; older ones stay at `/now/<filename>` and are listed under "Previous updates" on every now page. The newest update's own URL is prerendered as a redirect to `/now`. The routes pass `slug` and `updates` to the component, which mdsvex forwards to `Now.svelte` (frontmatter wins on a name clash, so don't reuse frontmatter keys for props). Sveltia's `now` collection creates new files; never edit an old update to post a new one.
- `template` maps to an mdsvex template in `mdsvex.config.js`: `development` → `src/lib/layouts/Post.svelte`, `now` → `src/lib/layouts/Now.svelte`, `colophon` → `src/lib/layouts/Colophon.svelte`. mdsvex 0.x called these layouts and read a `layout:` key; 1.x ignores `layout:`.
- **Markdown is PFM, not CommonMark.** `_x_` is emphasis and `*x*` is strong (`**x**` is strong inside strong); setext headings, indented code blocks, trailing-space line breaks and bare urls are plain text, and a `[text][ref]` with no definition fails the build. Sveltia's markdown editor writes CommonMark, so check emphasis in anything written through `/admin`. `@mdsvex/migrate` converts CommonMark documents.
- Frontmatter dates stay strings (`2026-04-29`). `getPosts()` turns them into ISO timestamps, which the JSON API and RSS have always served.
- Code is highlighted by Prism through the `highlight` function in `mdsvex.config.js`, not mdsvex's default twinkleplop, so the `language-*` and token classes the theme-token styles target stay. Markdown image urls stay as written (`import_images: false`).
- Only `published: true` posts are listed; sorted by `date` descending. Canonical loader: `getPosts()` in `src/lib/blog/posts.ts`.
- In-post images: import them in a `<script>` block with explicit widths and quality (`import cover from "#lib/assets/images/blog/foo.jpg?enhanced&w=1344;1080;720;540&quality=50";`) and render them with the `Image` component (`<Image src={cover} alt="…" />`). Without `w=`, enhanced-img only builds 1x/2x variants for an imported image, browsers ignore `sizes`, and every phone downloads the full-size file. `Image` sets `sizes` to the measured width of the `Longform` article column, so posts don't pass one; update it if that column changes. The widths cover a 672px column at 1x/2x and phones at 2x/3x; enhanced-img never upscales past the source width. Give the first image `fetchpriority="high"` and `feedImage={true}`, and the rest `loading="lazy"`.

- `mainImage` (the file name of the cover in `src/lib/assets/images/blog`) and `mainImageAlt` (the same text as that image's `alt`): `getCover()` in `src/lib/blog/covers.ts` crops the cover to 1200×630 for link previews and the feed. `tests/social-meta.test.ts` fails if a post with an image lacks them or the two descriptions differ.
- Start sections at `##`: the title is the page's `h1`, and a test fails on a skipped level.
- `Post.svelte` adds "I wrote this in …" to posts from two or more calendar years before the last commit.
- Renaming a tag? Add the old name to `RENAMED` in `src/routes/blog/tags/[tag]/+page.server.ts`, which redirects its page.
- `blueskyPost` (optional): web address of the site's own Bluesky post about the article. Its replies show under the post (see AT Protocol).

## AT Protocol

- The blog is published to the owner's AT Protocol (Bluesky) account as [standard.site](https://standard.site) records: one `site.standard.publication` and one `site.standard.document` per published post. They hold metadata and a link, not the article text.
- The account is `did:web:www.antoniorossi.net`, so `/.well-known/did.json` on this site **is** the account's identity: if it goes missing, redirects or names the wrong key, the account stops working. The ID can never change. It uses `www` because the bare domain redirects there and did:web resolvers reject redirects, so `www` must never become a redirect. Never delete the account either: Bluesky then blocks its ID for good ([bluesky-social/atproto#3455](https://github.com/bluesky-social/atproto/issues/3455)).
- `PUBLIC_ATPROTO_SIGNING_KEY` and `PUBLIC_ATPROTO_HOST` (the account's server) fill that document and switch everything on. Update both when the account moves host. `vite.config.js` inlines them as `__ATPROTO_SIGNING_KEY__` and `__ATPROTO_HOST__`; while they are unset no page mentions AT Protocol, and the `.well-known` files and `api/atproto.json` answer 404. Playwright's web server sets made-up ones, so tests always cover the "on" build.
- `src/lib/atproto.ts` builds every AT URI. A document's key comes from the post's date and slug, so changing either deletes its record and creates a new one on the next deploy. Never change `PUBLICATION_URI`'s key.
- Readers trust a record only if the site names it back: `Post.svelte` renders `<link rel="site.standard.document">` and `routes/[x+2e]well-known/[file]` serves `site.standard.publication`, plus `did.json` and `atproto-did`, which makes `antoniorossi.net` the account's handle. `netlify.toml` sets their content type. SvelteKit's `*` prerender entry skips escaped route names, hence the route's `entries`. `handleInvalidUrl` lets the crawler pass `at://` links only.
- `scripts/netlify-plugin-atproto` runs on Netlify's `onSuccess`, in production only, once the pages are live. It compares the account's records with the prerendered `api/atproto.json` and writes the differences, using `ATPROTO_APP_PASSWORD`. A failure is reported in the deploy log without undoing the deploy, and the next deploy retries.
- `BlueskyReplies.svelte` contacts Bluesky only when the reader presses "Show replies", and loads `src/lib/bluesky.ts` then too. Keep it that way: no avatars, no reply count fetched up front. It leaves out replies that are hidden, labelled, or by people who opted out of being shown to signed-out visitors.
- Type internal links with `LinkPath` (`src/lib/types.ts`), not `$app/types`' `Path`: with the endpoints included, the union is too large for `resolve()` to type-check.

## Contact form

- `/contact` posts JSON to `src/routes/api/contact/+server.ts`. The endpoint validates the fields, verifies the Cloudflare Turnstile token, then forwards the message as form-encoded data to `/__forms.html`, where Netlify Forms collects it.
- `static/__forms.html` exists only so Netlify's build-time parser registers the `contact` form. Keep its field names in sync with the endpoint.
- Env vars (see `.env.example`): `vite.config.js` inlines `PUBLIC_TURNSTILE_SITE_KEY` at build time as `__TURNSTILE_SITE_KEY__`, falls back to Cloudflare's always-pass test key when it's unset, and fails a Netlify production build (`CONTEXT=production`) without it. Never read it through `$env/dynamic/public`: that makes every prerendered page fetch `/_app/env.js` from the Netlify function on each visit. `TURNSTILE_SECRET_KEY` is declared in `src/env.ts` (dynamic, so it is read by the function on each request, never inlined) and imported from `$app/env/private`; it falls back only in `npm run dev`; in production a missing secret makes the endpoint return 503. `npm run dev` always skips the Netlify hand-off and logs the submission instead.
- Messages only arrive if Netlify form detection is enabled for the site and both keys are set in Netlify's environment variables.
