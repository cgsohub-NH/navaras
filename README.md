# NAVARAS — Student Innovation, Growth, Career & Earning Platform

NAVARAS is a full-stack student innovation platform built with **React 19 + Vite 8 + TypeScript + Tailwind CSS v4** on the frontend, an **Express + Node.js (`server.ts`)** backend, **PostgreSQL (Cloud SQL + Drizzle ORM)** for relational platform data, and **Firebase Authentication / Firestore** for user auth and community records. It is also packaged as an installable **Progressive Web App (PWA)** for Android, iOS, and Desktop.

## Architecture Summary

| Layer | Technology | Notes |
| --- | --- | --- |
| Frontend | React 19, Vite 8, TypeScript, Tailwind CSS v4, Framer Motion | Outputs static assets to `dist/` |
| PWA | `vite-plugin-pwa` (Workbox) | Generates `dist/sw.js` & `dist/manifest.webmanifest` |
| Backend API | Express 4 + TypeScript (`server.ts`, executed via `tsx`) | Serves `/api/*`, auth guards, and SPA static files in production |
| Database | PostgreSQL (Drizzle ORM) + Firebase Firestore | 60+ relational tables + Firestore security rules |
| Auth | Firebase Authentication | Client tokens verified server-side |

> **Important Hosting Note:** Because NAVARAS includes an Express backend (`server.ts`) and PostgreSQL connection, **Cloudflare Pages alone can only host the static `dist/` frontend**. It cannot execute `server.ts` or connect directly to PostgreSQL. See both deployment options below.

---

## Local Development

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env` and fill in your real values (never commit `.env`):
   ```bash
   cp .env.example .env
   ```
3. Run the full-stack development server (port `3000`):
   ```bash
   npm run dev
   ```

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start Express + Vite dev middleware on port `3000` |
| `npm run build` | Build production frontend & PWA bundle into `dist/` |
| `npm start` | Start production Express server (`tsx server.ts`) serving `/api/*` and `dist/` |
| `npm run lint` | Run TypeScript type check (`tsc --noEmit`) |

---

## Production Deployment Options

### Option 1 (Recommended — Full-Stack Single Host, e.g., AI Studio Publish / Cloud Run / Render)
Best for running both the React frontend and Express/PostgreSQL `/api/*` backend together on one HTTPS URL:
- **Build command:** `npm run build`
- **Start command:** `npm start`
- **Port:** `3000` (or `process.env.PORT`)
- **Required environment variables:** `NODE_ENV=production`, `APP_URL`, `SQL_HOST`, `SQL_USER`, `SQL_PASSWORD`, `SQL_DB_NAME`, and optional `GEMINI_API_KEY`
- HTTPS/SSL is provided automatically by the host.

### Option 2 (Vercel Hosting for Frontend + Separate Node Backend)
`vercel.json` is included with Vite build settings (`npm run build` → `dist`), SPA route rewrites, security headers, and PWA manifest/service worker headers (`application/manifest+json`, `Service-Worker-Allowed: /`, `no-cache`).
- Connect your GitHub repository in **Vercel** → **Add New Project**.
- Framework Preset: **Vite** | Build Command: `npm run build` | Output Directory: `dist` | Root Directory: `./`
- Because `server.ts` + PostgreSQL + local file uploads require a persistent Node server, deploy `server.ts` separately (e.g., Cloud Run, Render, Railway, Fly.io) and add this rewrite at the **top** of `vercel.json` `rewrites`:
  ```json
  { "source": "/api/(.*)", "destination": "https://YOUR_BACKEND_ORIGIN/api/$1" }
  ```
- Configure **public** Supabase variables in Vercel only if using optional Supabase features: `VITE_SUPABASE_URL` and **either** `VITE_SUPABASE_ANON_KEY` **or** `VITE_SUPABASE_PUBLISHABLE_KEY` (never `sb_secret_*` or `service_role`).

### Option 3 (Cloudflare Workers Static Assets / Pages for Frontend + Separate Node Backend)
`wrangler.toml` is configured for Cloudflare Workers Static Assets (`name = "nh-navaras"`, `directory = "./dist"`, `not_found_handling = "single-page-application"`):
- Connect your GitHub repository to **Cloudflare Workers & Pages** → **`nh-navaras`**.
- **Build command:** `bun run build` (or `npm run build`)
- **Deploy command (Workers Builds):** `npx wrangler deploy`
- **Config files included:** `wrangler.toml` and `public/_headers` (security headers + `application/manifest+json` + `Service-Worker-Allowed: /` + `no-cache` for `sw.js` and `manifest.webmanifest`).
- Note: Do **not** add `/* /index.html 200` to `_redirects` when using `not_found_handling = "single-page-application"`, as Cloudflare Workers rejects self-referencing wildcard rules as an infinite loop.
- Set frontend environment variables in Cloudflare (`VITE_API_BASE_URL` pointing to your deployed Express backend origin, plus optional `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` or `VITE_SUPABASE_PUBLISHABLE_KEY`).

### Google AdSense Readiness Pages
Standalone public pages are ready for future review:
- `/about` (`About Us`), `/contact` (`Contact Us`), `/privacy` (`Privacy Policy`), `/terms` (`Terms and Conditions`), plus `/robots.txt`.
- No fake ads are inserted, and no ads are shown in login, registration, payment, or submission flows.

---

## PWA Installation Guide

NAVARAS uses `vite-plugin-pwa` with:
- Unified Web App Manifest (`/manifest.webmanifest` and mirrored `/manifest.json`) with `name: "NAVARAS"`, `short_name: "NAVARAS"`, `display: "standalone"`, `start_url: "/"`, `scope: "/"`.
- Icons: `192×192`, `512×512`, `512×512` maskable, and `180×180` PNG `apple-touch-icon`.
- Branded offline fallback page: `/offline.html`.
- Service worker security rules: `/api/*`, `/__/*`, `/uploads/*`, Firebase Auth/Firestore/Storage, and Supabase endpoints are strictly **`NetworkOnly`** so private student, auth, wallet, and payment data are never cached.
- Automatic update detection (`skipWaiting`, `clientsClaim`, `cleanupOutdatedCaches`, and non-blocking "App update ready" banner).

### Installing on Each Device
- **Android (Chrome):** Open the live HTTPS site (not inside an embedded preview frame) → tap **Install App** (or menu `⋮` → **Install app**).
- **iPhone / iPad (Safari):** Open the live HTTPS site in Safari → tap **Share** → **Add to Home Screen** → **Add**.
- **Desktop (Chrome / Edge):** Open the live HTTPS site → click the **Install** icon in the address bar or click **Install App**.

> Note: Browsers intentionally suppress `beforeinstallprompt` inside embedded preview iframes (such as the AI Studio editor preview) and in-app WebViews (WhatsApp, Instagram, Telegram).

---

## Supabase Schema & Storage Migration

Run `supabase/migrations/0001_navaras_full_schema.sql` in **Supabase Dashboard → SQL Editor** (safe and idempotent — preserves existing `profiles`, `ideas`, `idea_votes`, and `events` rows). It sets up:
- Roles (`student`, `admin`, `college`) with privilege-escalation protection triggers
- `activities_tasks`, `task_submissions` (server timestamps + `is_late` check), `projects`, `teams`, `team_members`, `achievements`, `certificates`, `notifications`, and `app_settings`
- Strict Row Level Security (RLS) on every table
- Storage buckets & policies (`profile-images`, `project-files`, private `task-submissions`)

---

## Security & Git Checklist

- `.gitignore` excludes `.env*` (except `.env.example`), `node_modules/`, `dist/`, `dev-dist/`, and `uploads/`.
- Never commit API keys, database passwords, service account JSON files, or `.env`.
- Keep all server-only secrets (`SQL_*`, `GEMINI_API_KEY`) strictly on the backend without a `VITE_` prefix.
- Ensure `firestore.rules` is deployed whenever Firestore rules change.
