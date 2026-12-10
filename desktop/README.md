# Brand Kit desktop shell

Electron wrapper around the Next.js Brand Kit UI (`/brand-kit`). Feels like an
installed Mac app: dock icon, window title, native menu bar, and
**Brand Kit → Check for Updates…**.

## Architecture

| Layer | Role |
| --- | --- |
| `desktop/main.cjs` | Electron main process, window chrome, Downloads path, single-instance lock |
| `desktop/menu.cjs` | macOS app menu (About, Check for Updates…, Hide, Quit) |
| `desktop/updater.cjs` | `electron-updater` → GitHub Releases (**app binary only**) |
| `desktop/server.cjs` | Starts the **bundled local** Next engine (`next dev` in source; standalone when packaged) |
| `desktop/preload.cjs` | Thin, sandboxed bridge (`window.brandKitDesktop`) |
| Next app | Brand Kit UI + `POST /api/brand-kit` PDF→zip (Sanity project stays `zpznp62m`) |

### Why a local engine starts

Brand Kit is a real Mac app (Electron), not a bookmark to Vercel. PDF parsing and
zip packaging need a Node runtime (`pdf-parse` / `pdfjs-dist`). The shell boots a
**bundled Next standalone server on 127.0.0.1** next to the `.app` — same machine,
no cloud round-trip for generate. The splash “Starting the local Brand Kit
engine…” is that boot, not a remote website.

Dev loads `http://127.0.0.1:3847/brand-kit` (override with `BRAND_KIT_PORT`).
Packaged builds ship the Next **standalone** server under `Contents/Resources/next`
(including `pdfjs-dist` workers). Generated zips save to the user’s **Downloads**
folder via Electron’s download path.

## Run locally (Mac)

From the repo root (this branch):

```sh
npm install
# If Electron's binary is missing (allow-scripts gate), approve it once:
#   npm approve-scripts electron && npm rebuild electron
# optional: vercel env pull .env.local
npm run desktop
```

That opens the Electron window and boots Next if port 3847 is free. You can also
run `npm run dev -- --port 3847` in another terminal; the shell will reuse it.

### Install a packaged build (Dock-pinnable)

```sh
npm run desktop:dir
# → desktop-dist/mac-arm64/Brand Kit.app
cp -R "desktop-dist/mac-arm64/Brand Kit.app" /Applications/
open -a "Brand Kit"
```

Or `npm run desktop:dist` for a `.dmg`/`.zip`. Pin via Dock → right-click →
**Options → Keep in Dock**.

Until Apple signing/notarization is wired, first launch may need
**right-click → Open** (Gatekeeper).

If the Dock icon appears with no window, the local Next server failed to start
(an error dialog should show). Rebuild with `npm run desktop:dir` and re-copy
to `/Applications`.

## What “Check for Updates…” does today

**Scope (intentional):**

| Piece | How it updates |
| --- | --- |
| Desktop `.app` / shell | GitHub Releases via `electron-updater` (this menu) |
| Catalog / CMS content | Sanity (`zpznp62m`) — edit in Studio, not this menu |
| Web preview / production site | Vercel (PRs → preview; `main` → production). **Does not host the Mac binary.** |

1. **Dev / `npm run desktop`**  
   Dialog: development build; app updates aren’t published from source mode.

2. **Packaged `.app`**  
   `electron-updater` checks GitHub Releases on `keydillon2/encoding-brand-strategy`.  
   Update available → download → relaunch. Up to date / errors → clear dialogs.

3. **Background**  
   Packaged apps quietly check a few seconds after launch (prompts only when an
   update exists).

Publishing a desktop release (once you’re ready):

```sh
# after desktop:dist, with GH credentials that can create releases
npx electron-builder --mac --publish always
```


## Signing & notarization (blocked without Dillon)

Hardened Runtime is enabled in electron-builder, but **`identity` is `null`** so
local packs stay unsigned.

| Need | Why | Who |
| --- | --- | --- |
| Apple Developer Program (~$99/yr) | Developer ID Application cert | Dillon (purchase / account) |
| Cert + notary credentials in CI | Gatekeeper-clean installs, stapled notarization | Dillon (irreversible account choice) |

Until those exist, the update *plumbing* works; distribution still needs the
right-click Open workaround. Do **not** commit `.p12` / notary keys.

## Markdown cleanup (PDF → zip)

After PDF text extract and before zip, Brand Kit runs a **local heuristic**
pipeline (`lib/brand-kit/cleanup.ts`): soft-wrap reflow, page-marker removal,
section heading/list formatting. Response header `X-Brand-Kit-Cleanup` is
`heuristic` or `llm`.

Optional LLM polish (off by default):

```sh
# .env.local
BRAND_KIT_LLM_POLISH=1
OPENAI_API_KEY=…          # or ANTHROPIC_API_KEY / AI_GATEWAY_API_KEY
# BRAND_KIT_LLM_MODEL=gpt-4o-mini
```

Without a key (or with the flag off) the heuristic path is used unchanged.

Offline demo / regenerate sample:

```sh
npm run brand-kit:cleanup-demo -- "/path/to/brand.pdf"
# → .artifacts/brand-kit-cleanup-demo/*.md + zip
```

## Sanity

Unchanged: project `zpznp62m`, datasets `development` / `production`. No new
Sanity project, no standalone `studio/` package.
