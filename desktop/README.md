# Brand Kit desktop shell

Electron wrapper around the Next.js Brand Kit UI (`/brand-kit`). Feels like an
installed Mac app: dock icon, window title, native menu bar, and
**Brand Kit → Check for Updates…**.

## Architecture

| Layer | Role |
| --- | --- |
| `desktop/main.cjs` | Electron main process, window chrome, single-instance lock |
| `desktop/menu.cjs` | macOS app menu (About, Check for Updates…, Hide, Quit) |
| `desktop/updater.cjs` | `electron-updater` → GitHub Releases |
| `desktop/server.cjs` | Starts Next (`next dev` locally, standalone server when packaged) |
| `desktop/preload.cjs` | Thin, sandboxed bridge (`window.brandKitDesktop`) |
| Next app | Existing Brand Kit UI + `POST /api/brand-kit` (Sanity project stays `zpznp62m`) |

Dev loads `http://127.0.0.1:3847/brand-kit` (override with `BRAND_KIT_PORT`).
Packaged builds ship the Next **standalone** server under `Contents/Resources/next`.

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

1. **Dev / `npm run desktop`**  
   Shows a dialog: you’re on a development build; updates are not published from
   this mode. Explains the GitHub Releases path and the signing gap.

2. **Packaged `.app` from `desktop:dist`**  
   Runs `electron-updater` against GitHub Releases on
   `keydillon2/encoding-brand-strategy`.  
   - Update available → prompt to download → prompt to relaunch.  
   - Up to date → confirmation dialog.  
   - No releases / network error → clear error dialog.

3. **Background**  
   Packaged apps also perform a quiet check a few seconds after launch (only
   prompts when an update exists).

Publishing a release (once you’re ready):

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

## Sanity

Unchanged: project `zpznp62m`, datasets `development` / `production`. No new
Sanity project, no standalone `studio/` package.
