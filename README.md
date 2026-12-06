# Gym Fuel

A personal meal and macro tracker for iPhone, built as a PWA. All data stays on the phone (IndexedDB).

> This README grows with each build step. Sections marked *(later)* are not built yet.

## Stack

Vite · React · TypeScript · Tailwind CSS · Dexie (IndexedDB) · vite-plugin-pwa (custom service worker in `src/sw.ts`) · GitHub Pages.

## Project layout

```
src/
  app/        App shell: routes, bottom tab bar (generated from app/tabs.tsx), update banner
  db/         Dexie schema, types, seed data, settings helpers
  features/   One folder per screen: today, log, history, coach, settings
  lib/        Pure helpers: macro math, Africa/Tunis dates
  sw.ts       Service worker: offline precache + push notifications
public/       logo.svg is the source for all generated icons and splash screens
pwa-assets.config.ts   Icon / iOS splash screen generation
.github/workflows/deploy.yml   Build and deploy to GitHub Pages on every push to main
```

## Run locally

Needs Node 22.22+ (Node 24 recommended).

```bash
npm install
npm run dev        # http://localhost:5173, hot reload (service worker disabled in dev)
npm run build      # production build into dist/
npm run preview    # serve dist/ at http://localhost:4173 (service worker enabled)
```

To reset the app to fresh seed data in a desktop browser: DevTools → Application → Storage → **Clear site data**.

## Deploy to GitHub Pages

1. Create an **empty** repository on GitHub, for example `gym-fuel` (public, or private if your plan includes Pages for private repos).
2. Push this folder:

   ```bash
   git init
   git add .
   git commit -m "Gym Fuel v1: app shell, database, seed data, PWA"
   git branch -M main
   git remote add origin git@github.com:<your-user>/gym-fuel.git
   git push -u origin main
   ```

3. On GitHub: **Settings → Pages → Build and deployment → Source: GitHub Actions**.
4. Open the **Actions** tab. If the first run failed because Pages wasn't enabled yet, click **Re-run all jobs**.
5. Your app is at `https://<your-user>.github.io/gym-fuel/`.

The workflow sets the Vite `base` path from the repository name automatically, so you can name the repo anything.

Every later `git push` to `main` redeploys. The installed app shows a **"A new version is available → Update"** banner and checks for updates hourly.

## Install on iPhone

1. Open the GitHub Pages URL in **Safari**. (Other browsers can also add to the Home Screen on recent iOS, but Safari is the safest choice.)
2. Tap **Share → Add to Home Screen → Add**.
3. Open **Gym Fuel** from the Home Screen. It runs full screen, works offline, and keeps its own storage, separate from Safari's.

> Data added in Safari is not shared with the Home Screen app. Use the installed app only.

## Gemini API key *(later — step 6)*
## Reminders: Cloudflare Worker, KV, VAPID keys *(later — step 8)*
## Backup and restore

All data lives only on your phone, and iOS can clear a web app's storage (low disk space, removing the app from the Home Screen). **Export a backup weekly.** Today shows a reminder when the last backup is 7+ days old.

- **Settings → Backup → Export backup (JSON)**: on iPhone this opens the share sheet. Choose **Save to Files** (e.g. iCloud Drive), AirDrop it, or send it to yourself. The file is `gym-fuel-backup-YYYY-MM-DD.json`.
- **Export meal log (CSV)**: one row per logged item with kcal/protein/carbs/fat, for Excel or Google Sheets.
- **Restore from backup…**: pick a backup file, check the summary, then tap twice to confirm. It **replaces** everything on the phone.
- Your **Gemini API key** and **Worker secret** are never written to backup files, and a restore keeps the ones already on the phone. After restoring on a new phone, enter them again in Settings.
- **Persistent storage** (also in the Backup card) asks the browser not to clear the app's data on its own. iOS may still refuse, so backups remain the real safety net.
