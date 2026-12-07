# Gym Fuel

A personal meal and macro tracker for iPhone, built as a PWA. All data stays on the phone (IndexedDB).

> This README grows with each build step. Sections marked *(later)* are not built yet.

## Stack

Vite · React · TypeScript · Tailwind CSS · Dexie (IndexedDB) · barcode-detector (ZXing WebAssembly) · vite-plugin-pwa (custom service worker in `src/sw.ts`) · GitHub Pages.

## Project layout

```
src/
  ai/         AI provider interface, Gemini client, coach prompt/context, chat + log-card logic
  app/        App shell: routes, bottom tab bar (generated from app/tabs.tsx), update banner
  db/         Dexie schema, types, seed data, settings helpers
  features/   One folder per screen: today, log, history, coach, settings (+ barcode: scanner and new-product sheet)
  lib/        Helpers: macro math, Africa/Tunis dates, Open Food Facts client, barcode decoder (lazy-loaded)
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

## AI coach (Gemini)

The **Coach** tab is a chat. Describe a meal (“2 eggs and a tabouna sandwich with tuna”) or send a photo, and the coach
estimates the macros and shows a **log card**: change the meal, tap an item to edit its name, portion or macros, then
tap **Log it** (or **Discard**). Nothing is logged without that tap, and **Undo** on the card removes what it logged.
It also answers questions, and has one-tap prompts: *What should I eat?*, *Plan my day*, *Summarize today*.

**Set up (once):**

1. Open [Google AI Studio → API keys](https://aistudio.google.com/apikey), sign in with a Google account and create a key
   (the free tier is enough).
2. In Gym Fuel: **Settings → AI coach**, paste the key, tap **Save and test**. You should see “Connected to gemini-3.8-flash ✓”.

**Model:** empty means `gemini-3.8-flash` (the current stable Flash model). If Google retires it or you hit limits, type
another model id in Settings, e.g. `gemini-3.5-flash-lite` (lighter, higher free limits) or `gemini-flash-latest`
(always the newest Flash). Current ids: <https://ai.google.dev/gemini-api/docs/models>.

**Privacy:**

- The key is stored only on the phone (IndexedDB) and is never written to backup files.
- The app calls Google’s Gemini API directly from the phone, with `store: false`, so Google doesn't keep the conversation
  on its side. There is no server in between.
- Each coach message sends: your targets, today's log, totals for the last 7 days, your food library and the chat so far
  (photos only for the latest few messages, resized to 1024 px). Nothing is sent unless you use the Coach tab.
- On Google's free tier, Google may use prompts to improve its products. Don't send anything you wouldn't want reviewed.
- The chat history stays on the phone (not in backups). **New chat** deletes it.

**Errors:** a rejected key or unknown model links to Settings; rate limits (free tier: a few requests per minute) and
offline show a **Retry** button. Logging in the Log tab never needs the internet.

**Adding another provider later** (Groq, Claude): implement the `AiProvider` interface in `src/ai/types.ts`
(`runTurn` with tool calls, `ping`) and return it from `getProvider()` in `src/ai/index.ts`.

## Barcode scanning

**Log → the barcode icon** in the search bar opens the camera. Point it at the barcode, and it reads EAN-13, EAN-8,
UPC-A and UPC-E.

- **A product you've scanned before** opens straight from your library and only asks for the quantity. This works offline.
- **A new product** is looked up on [Open Food Facts](https://world.openfoodfacts.org) (free, no key). You get its
  name and the label values per 100 g, all editable. Pick what one serving means in the app: **100 g**, the product's own
  serving (e.g. **1 serving · 45 g**) or any number of grams. **Save to my foods** saves it with its barcode, then you pick
  the quantity and meal.
- **Not in Open Food Facts, or offline:** the same form opens empty. Copy the values from the label, and the barcode is
  still saved, so the next scan finds it. Products sold in Tunisia are often missing, so you can add them on
  openfoodfacts.org or with their app.
- **Camera blocked or not focusing?** Type the number printed under the barcode in the field at the bottom of the scanner.
  iOS asks for camera permission when the scanner opens. If you denied it, set iPhone Settings → Apps → Safari →
  Camera to *Ask* or *Allow*, then reopen the app.

iOS Safari has no built-in barcode API, so the app uses the ZXing decoder compiled to WebAssembly (`barcode-detector`
package). The decoder (~950 KB) is shipped with the app and cached for offline use, not loaded from a CDN, and it only
loads when you open the scanner.

## Reminders: Cloudflare Worker, KV, VAPID keys *(later — step 8)*
## Backup and restore

All data lives only on your phone, and iOS can clear a web app's storage (low disk space, removing the app from the Home Screen). **Export a backup weekly.** Today shows a reminder when the last backup is 7+ days old.

- **Settings → Backup → Export backup (JSON)**: on iPhone this opens the share sheet. Choose **Save to Files** (e.g. iCloud Drive), AirDrop it, or send it to yourself. The file is `gym-fuel-backup-YYYY-MM-DD.json`.
- **Export meal log (CSV)**: one row per logged item with kcal/protein/carbs/fat, for Excel or Google Sheets.
- **Restore from backup…**: pick a backup file, check the summary, then tap twice to confirm. It **replaces** everything on the phone.
- Your **Gemini API key** and **Worker secret** are never written to backup files, and a restore keeps the ones already on the phone. After restoring on a new phone, enter them again in Settings.
- **Persistent storage** (also in the Backup card) asks the browser not to clear the app's data on its own. iOS may still refuse, so backups remain the real safety net.
