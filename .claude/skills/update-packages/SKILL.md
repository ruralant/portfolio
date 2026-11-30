---
name: update-packages
description: Update the portfolio's pnpm dependencies and vendored packages (Sveltia CMS in static/admin) to their latest safe versions — vet every candidate (release age, provenance, deprecation, publisher change, new install scripts, Node engine vs .nvmrc, peer ranges under strictPeerDependencies), apply patch/minor bumps, and ask the user before any major upgrade. Use whenever the user asks to update/upgrade/bump packages or dependencies (including Sveltia CMS), run pnpm update/outdated, check for outdated or vulnerable packages, or says something like "are my deps up to date?". Also use to answer questions about how dependency updates are done here.
---

# Update pnpm packages (safely)

The goal is "latest", but only a latest that has earned some trust. A hijacked
maintainer token or a poisoned release is usually caught and yanked within
days, so a release must be **at least 7 days old** before it goes in, and every
candidate is vetted before anything is installed. **Major upgrades are never
applied without asking the user first.**

pnpm 11 enforces the age floor itself, tree-wide and cheaply: pass
`--config.minimum-release-age=10080` (minutes) to every `pnpm add` / `pnpm audit
--fix` in this procedure, and transitive packages resolved fresh get the same
7 days. Without the flag pnpm's default floor is 1 day.

This skill touches only `package.json`, `pnpm-lock.yaml` and the files of
vendored packages (and source files when a major upgrade or a prettier bump
requires it). It never commits and
never uses `npm install` — pnpm is the package manager and CI installs with
`--frozen-lockfile`. `npm view` is fine for read-only registry questions. A run
that changed dependencies ends by bumping the site's own `"version"` — at least
a minor (step 8).

## Project rules that override "latest"

- **`strictPeerDependencies: true`** (`pnpm-workspace.yaml`): a bump that falls
  outside another direct dependency's peer range fails the install. The vetting
  script checks peer ranges both ways and says whether a coupled bump resolves
  it. "Blocked until it widens" means: don't offer it, report it. TypeScript 7 is
  the standing example — `@sveltejs/kit`, `svelte-check` and `typescript-eslint`
  all cap it at 6.x.
- **0.x packages: a minor is a major.** `@tailwindcss/typography`,
  `prettier-plugin-tailwindcss`, `mdsvex` and `@sveltejs/load-config` are on
  `0.x`, so `0.5 → 0.6` is a breaking-change release and goes through the major
  path. The script already classifies them that way.
- **Netlify and CI build on the Node major in `.nvmrc`** (24; `netlify.toml`
  `NODE_VERSION`, `engines` and `devEngines` all agree) with `engine-strict=true`
  in `.npmrc`, so a release whose `engines.node` excludes it fails the deploy.
  The script flags it. Bumping Node is out of scope — report it, don't do it.
- **Dependency build scripts are blocked unless `allowBuilds` in
  `pnpm-workspace.yaml` allows them.** `esbuild` and `sharp` are set to `false`
  on purpose: both ship prebuilt binaries as optional platform packages
  (`@esbuild/*`, `@img/sharp-*`), so their install scripts aren't needed. A
  package whose new version _gains_ an install script is new surface (step 5).
- **`minimumReleaseAgeExclude`** in `pnpm-workspace.yaml` lists exact versions
  that were let in under the age floor. Never add to it on your own. An entry
  whose version is no longer in `pnpm-lock.yaml` does nothing; mention it in the
  report so the user can drop it.
- **Vendored packages aren't in `package.json`.** They are committed as files,
  so `pnpm outdated` can't see them; the `VENDORED` list in `vet-updates.mjs`
  names each one and the file that records its version. Today that is
  `@sveltia/cms`: the bundle `static/admin/sveltia-cms.js` and its on-demand
  `static/admin/chunks/`, with the version and the upgrade commands in the
  comment in `static/admin/index.html`. The script vets them like any other
  package and marks them `vendored`; step 3b applies them. A new vendored
  package needs an entry in `VENDORED`, or it falls behind unnoticed.
- **Ecosystem packages move together.** Treat each set as one decision:
  - `svelte`, `@sveltejs/kit`, `@sveltejs/vite-plugin-svelte`, `vite`,
    `svelte-check`, `@sveltejs/adapter-netlify`, `@sveltejs/enhanced-img` (a `vite`
    major usually needs a matching `@sveltejs/vite-plugin-svelte` major)
  - `tailwindcss` and `@tailwindcss/vite` (keep them on the same version)
  - `eslint`, `@eslint/js`, `typescript-eslint`, `eslint-plugin-svelte`,
    `eslint-config-prettier`
  - `prettier`, `prettier-plugin-svelte`, `prettier-plugin-tailwindcss`
  - `@commitlint/cli` and `@commitlint/config-conventional`

## Procedure

### 1. Preflight

```bash
git status --short package.json pnpm-lock.yaml
node -v && pnpm -v
```

`node -v` must match `.nvmrc`'s major (`devEngines` errors otherwise).
`package.json` may already carry uncommitted work, so **don't use `git checkout`
to roll back** — snapshot the files instead and restore from the snapshot:

```bash
mkdir -p /tmp/portfolio-pkg-backup && cp package.json pnpm-lock.yaml pnpm-workspace.yaml /tmp/portfolio-pkg-backup/
```

Then install exactly what the lockfile records. It changes neither file, and the
vetting script reads the installed versions: in a fresh clone or a new worktree,
`node_modules` is missing and the script stops with an error.

```bash
pnpm install --frozen-lockfile
```

### 2. Vet every outdated package (read-only)

```bash
node .claude/skills/update-packages/vet-updates.mjs          # human-readable
node .claude/skills/update-packages/vet-updates.mjs --json   # if you need to parse it
```

`--min-age-days=N` changes the age floor (default 7). Don't lower it on your own;
only if the user asks, and never below 3. Change the `minimum-release-age` flag
to match (`N × 1440`).

For each outdated direct dependency it prints the bump type, the **safe target**
(latest if it is old enough, otherwise the newest release on that line that is),
its age, whether it has npm provenance, its install scripts, and warnings:

| Warning                          | Meaning                                            | What to do                                                                                                                    |
| -------------------------------- | -------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| `held back` / `skip this round`  | latest is younger than the age floor               | take the older safe target, or skip; mention it in the report                                                                 |
| `DEPRECATED`                     | the target itself is deprecated                    | don't install; tell the user                                                                                                  |
| `PROVENANCE LOST`                | current was built with provenance, target wasn't   | **stop** — classic sign of a stolen publish token; tell the user, don't install                                               |
| `publisher changed`              | a different npm account published the target       | check the repo's releases/maintainers for a legitimate handover before installing; if unexplained, treat like provenance lost |
| `NEW install script(s)`          | target adds `preinstall`/`install`/`postinstall`   | read the script (`npm view <pkg>@<ver> scripts`) and tell the user; don't approve it silently                                 |
| `license A → B`                  | license changed                                    | mention it; ask if it's a move to a non-permissive licence                                                                    |
| `engines.node NEEDS …`           | target won't install on the `.nvmrc` Node major    | skip, report                                                                                                                  |
| `PEER … bump X to Y with it`     | needs a coupled bump to satisfy peer ranges        | install both together in one command                                                                                          |
| `PEER … blocked until it widens` | another dependency's peer range rejects the target | skip, report which package holds it back                                                                                      |

pnpm's own `trustPolicy: no-downgrade` would catch lost provenance tree-wide,
but it rejects entries already in the lockfile (`chokidar@4.0.3`, among others),
so don't reach for it by default.

### 3. Patch and minor bumps with no warnings

Install them together at their exact safe targets. Every dependency here is a
dev dependency, so pass `-D` (without it pnpm may move the package to
`dependencies`); pnpm writes the caret range `^x.y.z`:

```bash
pnpm add -D --config.minimum-release-age=10080 vite@8.3.4 svelte@5.57.3 …
```

If pnpm reports `ERR_PNPM_NO_MATURE_MATCHING_VERSION` for a transitive package,
something in the new tree needs a release younger than the floor: drop the
direct bump that pulled it in and report it.

Anything with a warning from the table above is handled individually, not
batched.

### 3b. Vendored packages

A `vendored` row is never `pnpm add`ed. Patch and minor bumps without warnings go
in directly; a major goes through step 4 first, like any other.

1. Run the upgrade commands from the comment in the file the row names, with the
   safe target as `<version>`, then update the version in that comment.
2. Before copying anything, check the tarball against the registry: the
   `sha512-` of `openssl dgst -sha512 -binary <tgz> | base64` must equal
   `npm view <pkg>@<version> dist.integrity`. A mismatch means stop and tell the
   user.
3. Read the release notes between current and target for changes to the files
   the bundle needs beside it (Sveltia's `dist/chunks/` arrived that way in
   0.262), to how it must be loaded (v5 warns on `type="module"`), and to the
   config options `static/admin/config.yml` uses. If the comment's commands no
   longer copy everything the package needs, fix the commands too.
4. Step 7 doesn't cover `/admin`: no test loads it. Once the build passes, serve it
   (`pnpm run preview`), open `/admin/` in headless Chromium and check that the
   sign-in screen renders and the console shows no configuration error or
   warning. Stop the preview before the Playwright run.

### 4. Major bumps — ask first

For each major (including 0.x minors), **before installing anything**:

1. Read what breaks. Open the GitHub releases/CHANGELOG for every version between
   current and target (the script prints the repo URL; `gh release list -R
owner/repo` / `gh release view <tag> -R owner/repo` or WebFetch the releases
   page). Look for removed APIs, changed defaults, new peer ranges, Node floor.
2. Check how this repo uses it: `grep -rn "<pkg>" src scripts tests vite.config.js
mdsvex.config.js eslint.config.js playwright.config.ts` and compare against the
   breaking changes. Say concretely which files would need edits (e.g. `mdsvex` is
   wired up in `mdsvex.config.js` and the three layouts in `src/lib/layouts/`).
3. Check peers: the script's `PEER` lines, plus `pnpm view <pkg>@<target>
peerDependencies` for anything transitive it can't see.
4. Ask the user with **AskUserQuestion** — one question per major (or per
   coupled set), up to four per call. Put the summary in the question: current →
   target, age, the breaking changes that actually touch this repo, and the
   files that would change. Options:
   - **Upgrade** — install it and fix whatever breaks in the code
   - **Skip for now** — leave it on the current major

Only upgrade the ones the user approved, each separately (so a failure is
attributable), and fix any code the upgrade breaks. If `CLAUDE.md` describes
behaviour or config that moved (it documents the Vite/SvelteKit setup in
detail), update it in the same change.

### 5. Install scripts (`allowBuilds`)

```bash
pnpm ignored-builds
```

The "Explicitly ignored" list should be exactly `esbuild` and `sharp`. Anything
under "Automatically ignored builds" is a package whose install script was
skipped because `allowBuilds` doesn't mention it: new install-script surface.
Show the user the script (`npm view <pkg>@<ver> scripts`, and `gypfile`), explain
what it does and whether the package works without it, and ask before running
`pnpm approve-builds <pkg>` (or `pnpm approve-builds '!<pkg>'` to deny it
explicitly). Never use `pnpm approve-builds --all`.

If `sharp` or `esbuild` changed version (`pnpm why sharp`), the build in step 7
is what proves their prebuilt binaries still load: Vite bundles with esbuild and
enhanced-img runs sharp on every image.

### 6. Security checks on the resulting tree

```bash
pnpm audit                # known vulnerabilities, including transitive deps
pnpm audit signatures     # registry signatures of everything installed
```

- `pnpm audit` findings with a fix inside the current ranges:
  `pnpm audit --fix update --config.minimum-release-age=10080`. **Never plain
  `--fix`**: its default method writes `overrides`, which pin transitive
  versions in config and silently outlive the advisory. Findings that need a
  major go back through step 4. Findings with no fix: report them, with the
  dependency path (`pnpm why <pkg>`), and whether it only affects the build
  (every dependency here is a dev dependency; the site ships prerendered HTML
  plus one Netlify function).
- `pnpm audit signatures` must report no invalid signatures. An invalid one
  means a tampered tarball — restore the snapshot and stop.

### 7. Verify — hard gate

```bash
pnpm install --frozen-lockfile
pnpm run check && pnpm run lint
```

`--frozen-lockfile` is what CI and Netlify run; it fails if `package.json` and the
lockfile drifted. `check` fails on warnings. If a prettier or prettier-plugin
bump makes `lint` fail on formatting only, run `pnpm run format` (the pre-commit
hook rejects unformatted files anyway) and list the reformatted files in the
report.

Then the Playwright suite, the only thing CI runs. It builds production and
previews it on `:4173`, but reuses anything already listening there, so stop any
running preview first. It takes a few minutes; tell the user it's running.

```bash
lsof -ti tcp:4173
PUBLIC_TURNSTILE_SITE_KEY=1x00000000000000000000AA pnpm exec playwright test
```

After a `@playwright/test` bump, run `pnpm exec playwright install chromium`
first, or every test fails on a missing browser.

If something fails, find which upgrade caused it: fix the code if it's a
straightforward API change, otherwise put that package back (`pnpm add -D
<pkg>@<old version>`) — or restore the three files from
`/tmp/portfolio-pkg-backup/` and run `pnpm install` to roll everything back —
and report it.

### 8. Bump the site version

Only once step 7 has passed, and only if something was actually upgraded,
vendored packages included (a run that changed nothing leaves the version alone).
The site's `"version"` is what `vite.config.js` bakes into the build as
`__APP_VERSION__`, shown in the footer, so a dependency update is a release like
any other. Pick the level from what went in:

- **Major** (`5.1.0 → 6.0.0`) — the site's platform moved: a major of `svelte`
  or `@sveltejs/kit` (the redesign on SvelteKit 3 took it `4.3.0 → 5.0.0`), or an
  upgrade that forced a visible change to the site.
- **Minor** (`5.1.0 → 5.2.0`) — everything else, including majors of tooling and
  libraries (`vite`, `tailwindcss`, `mdsvex`, `eslint`, `@playwright/test`…) and
  plain patch/minor batches. Never a patch bump.

Bump once per run, against the version at `HEAD`: if `package.json` already
carries an uncommitted bump (`git diff HEAD -- package.json | grep '"version"'`),
don't stack another on it — raise it only if this run needs a higher level.

```bash
pnpm version minor --no-git-tag-version --no-git-checks   # or: major
```

That rewrites only `"version"` in `package.json` (`pnpm-lock.yaml` doesn't
record it). `--no-git-tag-version` makes no commit and no tag; `--no-git-checks`
is needed because pnpm otherwise refuses to run on the working tree this
procedure just changed.

### 9. Report

A short table: package, from → to, bump type (mark vendored packages), and
anything skipped or held back with the reason (too young, peer-blocked, user declined, warning). Plus the site
version (old → new, and why that level), `pnpm audit`'s result, stale
`minimumReleaseAgeExclude` entries, and anything the user must decide. Then offer — don't do — a commit (this repo's convention is
`chore: update packages`; commitlint rejects anything that isn't a Conventional
Commit).

Leave `/tmp/portfolio-pkg-backup/` alone until the user is happy; it's their undo.
