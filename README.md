# Encoding Brand Strategy

An open-source tool to turn a brand-strategy PDF into a Markdown kit an agent can follow.
Licensed under [MIT](./LICENSE).

Built with Next.js (App Router, TypeScript, Tailwind). The catalog uses Sanity.
Brand Kit itself only needs Node.

## Run Brand Kit

```sh
git clone https://github.com/keydillon2/encoding-brand-strategy.git
cd encoding-brand-strategy
npm install
cp .env.example .env.local
npm run dev
```

Open http://localhost:3000/brand-kit, drop a PDF, and download the zip.
The server also writes that zip to `brand-kits/` in the project. That folder is gitignored, so source decks stay on the machine that generated them.

Finished thoughts are written into the kit when `.env.local` has one of `OPENAI_API_KEY`, `ANTHROPIC_API_KEY`, or `AI_GATEWAY_API_KEY`. The key belongs to whoever runs the server. Nothing in the repo calls a model on your behalf. With no key, Generate still returns the ordered extract.

On a Mac, `npm run desktop` opens the same screen in its own window. That shell is optional.

A hosted deploy can run the same page. Set the key in the host’s environment. Very large PDFs are a local run: the desktop server accepts files up to 300 MB.

## How changes ship

1. Ask Grok Build for a change. It works on a feature branch.
2. It runs `npm run lint` and `npm run build`, commits, pushes, and opens a pull request.
3. Vercel builds a preview for the pull request (it reads the Sanity `development` dataset).
4. You review the preview and merge. Merging to `main` deploys production
   (it reads the Sanity `production` dataset).

Working rules for agents are in [AGENTS.md](./AGENTS.md).

## Local setup for this repo

```sh
npm install
vercel env pull .env.local   # or copy .env.example to .env.local and fill it in
npm run dev
```

- Site: http://localhost:3000
- Brand Kit (PDF → Markdown zip): http://localhost:3000/brand-kit
- Studio (content editor): http://localhost:3000/studio

## Brand Kit desktop (Mac)

Electron shell with a native menu and **Check for Updates…**. Details:
[desktop/README.md](./desktop/README.md).

```sh
npm install
npm run desktop          # opens Brand Kit in an Electron window (boots Next on :3847)
npm run desktop:dist     # builds a .dmg/.zip under desktop-dist/
```

## Content

Sanity project `zpznp62m`, with datasets `development` and `production`.
The schema lives in `sanity/schemaTypes`. The `project` type has a title, slug, and summary.

Seed one example project into `development` (needs `SANITY_API_WRITE_TOKEN` in `.env.local`):

```sh
node --env-file=.env.local scripts/seed.mjs
```

## Agent tools (MCP)

`.cursor/mcp.json` connects Grok Build to Vercel, Sanity, and GitHub:

- **Vercel** and **Sanity** sign in with OAuth. Click *Connect* / *Needs login* in Grok Build.
- **GitHub** reads a token from the `GITHUB_PAT` environment variable. It's optional: the
  `gh` command line is already signed in and handles branches and pull requests.

No tokens are stored in this repo.
