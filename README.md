# Venkat Gudipati

Personal coaching site built with **Astro** and **Markdown**. No CMS — edit content as files in the repo.

## Content

| Path | Purpose |
|------|---------|
| [`src/data/site.ts`](src/data/site.ts) | Site name, nav, Topmate URL, homepage copy |
| [`src/content/pages/`](src/content/pages/) | Coaching, Training, Contact pages |
| [`src/content/posts/`](src/content/posts/) | Blog posts (one `.md` file per post) |

## Routes

- `/` — Home
- `/coaching/` — Coaching
- `/training/` — Training (legacy `/educate/` redirects here)
- `/blog/` — Blog index
- `/{slug}/` — Blog post
- `/contact/` — Contact

## Develop

```bash
npm install
npm run import:posts   # pull posts from the public WordPress REST API into Markdown
npm run dev
```

Open http://localhost:4321

## Build & deploy

```bash
npm run build
```

Output is static in `dist/`. Deploy that folder to Cloudflare Workers/Pages static assets, Netlify, or any static host. Point `venkatgudipati.com` at the new host when ready.

## Updating content

1. Edit Markdown under `src/content/` or copy in `src/data/site.ts`
2. Commit and deploy
3. Re-run `npm run import:posts` only if you want to refresh from the old WordPress site again
