<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

# What this repo is

encoding-brand-strategy is the public index/catalog of Dillon's apps. It is not a
copy of the personal site (dillonkey.com, Vercel project `dillon-portfolio`, Sanity
`7sgn2ssa`) and not a monorepo — it lists apps and does not run them.

Each app lives in its own repo (`signal-desk` is the pattern: own repo, GitHub
Actions release). Web apps get their own Vercel project on the same team; desktop
apps don't. An app gets its own new Free Sanity project only if it needs an editor;
never add datasets to `zpznp62m` (the plan allows 2, and both are already used).

Planned next step: extend the `project` schema with status (`idea` / `building` /
`live`), kind (`web` / `desktop`), `repoUrl`, `liveUrl`, and stack, and add
`/apps/[slug]`.

# Working rules for Grok Build (and any coding agent)

Dillon owns this repo and decides what ships. These rules keep the loop safe:
chat -> code change -> branch -> pull request -> Vercel preview -> Dillon merges.

## Git and GitHub
1. **Never push to `main`.** GitHub enforces this: `main` only accepts pull requests.
2. **One feature branch per change.** Branch from `main` (`feat/...`, `fix/...`, `chore/...`),
   commit there, push, and open a pull request with `gh pr create`.
3. **Run the checks before every commit:** `npm run lint` and `npm run build` must pass.
4. **Dillon merges.** Never merge a pull request, enable auto-merge, or approve your own PR.
   Share the PR link and the Vercel preview link, then stop.
5. **Never commit secrets.** No tokens, keys, or `.env*` files (only `.env.example`, names only).
   If you see a secret in a diff, stop and tell Dillon.

## Vercel
- Every pull request gets a preview deployment automatically. Find it with `gh pr checks`
  or `vercel ls`. Production deploys only happen when Dillon merges to `main`.
- Environment variables live in Vercel (Project -> Settings -> Environment Variables).
  Use `vercel env pull .env.local` to sync locally. Never print their values.
- Never touch other Vercel projects in the team (`dillon-portfolio`, `dillon-labs`)
  or any domain/DNS settings.

## Sanity
- The only Sanity project for this app is `zpznp62m` ("Encoding Brand Strategy").
  Datasets: `development` (local and Vercel previews) and `production` (after merge to `main`).
- **Never create a new Sanity project.** Never run `sanity init` or scaffold a standalone
  `studio/` package. The studio is already embedded at `/studio`, with schema in
  `sanity/schemaTypes`.
- **Use the `development` dataset** for any content you create, seed, or test.
  Write to `production` only when Dillon explicitly asks for that specific change.
- Make new schema fields optional so pages still render when they are empty.
- Never modify, delete, or point config at Sanity project `7sgn2ssa` (Dillon's portfolio)
  or `g0clfu2u` (deleted duplicate).
