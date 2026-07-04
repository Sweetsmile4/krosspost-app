# KrossPost — Action Bio Page

A Linktree-style "action bio page" for sellers: WhatsApp/Instagram/Call/Enquiry
buttons, an owner-only Editor and Dashboard behind a PIN, and a simulated
lead-flow pipeline.

## Run it locally in VS Code

1. Open this folder in VS Code.
2. Open a terminal (Ctrl+`) and run:
   ```
   npm install
   npm run dev
   ```
3. Open the URL it prints (usually http://localhost:5173).

That's it — no other setup needed.

## What's inside

- **Vite + React** — the build tool and UI framework.
- **Tailwind CSS v4** (via @tailwindcss/vite) — utility classes used throughout.
- **lucide-react** — the icon set used everywhere in the UI.
- src/App.jsx — the entire app (bio page, editor, dashboard, PIN gate).

## Important: storage is local-only right now

src/App.jsx starts with a small polyfill that makes window.storage work
using the browser's localStorage. That means:

- Your profile/link edits are saved only on the browser/device you edited
  them on.
- A visitor's enquiry form submission is saved only on their device — it
  will NOT show up in your Dashboard on your phone.

This is fine for trying out the whole flow (editing, viewing the public page,
submitting a test enquiry, watching it move through the lead pipeline) on one
device. It is not fine for a real launch, because real leads need to
reach you regardless of which visitor's phone they came from.

Before a real launch, swap the polyfill in src/App.jsx for a real
backend — e.g. a few tables in Supabase (https://supabase.com) (free tier)
with a couple of API calls instead of window.storage.get/set. Ask your
Claude conversation to help wire that up when you're ready — it's a
straightforward change confined to the storage calls, not a redesign.

## Deploy it

The easiest path is Vercel (free for this kind of project):

1. Push this folder to a GitHub repo:
   ```
   git init
   git add .
   git commit -m "KrossPost bio page"
   git branch -M main
   git remote add origin <your-empty-github-repo-url>
   git push -u origin main
   ```
2. Go to https://vercel.com -> Add New Project -> import that GitHub repo.
3. Vercel auto-detects Vite — leave the defaults and click Deploy.
4. You'll get a live URL (e.g. krosspost-app.vercel.app) in about a minute.
   That's the link you'd put in your Instagram bio.

Netlify works the same way if you'd rather use that: import the repo,
build command `npm run build`, publish directory `dist`.

Either way, remember: until you replace the storage polyfill with a real
backend, the deployed site will work for anyone who visits it, but each
visitor's data (and your own edits) will live only in their own browser.
