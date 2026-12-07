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
  features/   One folder per screen: today, log, history, coach, settings, reminders (+ barcode: scanner and new-product sheet)
  lib/        Helpers: macro math, Africa/Tunis dates, Open Food Facts client, barcode decoder (lazy-loaded)
  push/       Reminders: schedule logic shared with the Worker, Worker client, background sync, notification text
  sw.ts       Service worker: offline precache + push notifications (rewrites reminder text from local data)
worker/       Cloudflare Worker that sends the reminders (deployed separately, see "Reminders")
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

## Reminders (push notifications)

iOS can't schedule notifications for a Home Screen web app, so a tiny **Cloudflare Worker on your own free account**
sends them as Web Push messages through Apple's push service. Each minute it checks whether a reminder is due in
Africa/Tunis time.

```
Worker cron (every minute) ──push──▶ Apple Push Service ──▶ iPhone ──▶ Gym Fuel service worker ──▶ notification
```

**What the Worker stores** (one KV record): your push subscription (Apple's random push URL and keys), the reminder
schedule and gym routine, and, only if *Skip reminders you don't need* is on, today's checkmarks (which meals have
something logged, and whether protein is hit). **It never gets foods, amounts, targets or your Gemini key.** Every
request needs your shared secret.

**What's smart about it:**

- **Gym-aware.** Set your gym days, session time and split rotation (Push → Pull → Legs). Gym days get a morning brief
  ("Pull day 🏋️ gym at 18:00"), a pre-gym fuel reminder, a "time to go" reminder and a post-gym protein reminder.
  Rest days get a rest-day brief. Gym days also become **Training** days on Today automatically (rest days → Rest),
  and you can still switch by hand. Skipped a session? Set the next split on the Reminders page and the rotation follows.
- **Skips what you don't need** (Layer 3, optional). No "log lunch" if lunch is logged, no protein nudge once you've hit
  it, and the 16:00 "log check" only if nothing has been logged since breakfast.
- **Real numbers, computed on the phone.** The Worker's text is generic, and your phone fills in the numbers when the
  notification arrives: "Post-gym 🍗 You're at 92 / 160 g protein: 68 g to go", or "Lunch logged ✓ 1,350 kcal left".
  If that fails or takes more than 3 seconds, the generic text is shown instead. Settings → Reminders shows what
  happened to the last reminder ("personalized ✓" or the reason it wasn't).
  (Apple's newer *Declarative* Web Push format was tried first, but iOS showed those messages without waking the app,
  so the numbers could never be filled in. The Worker sends classic Web Push messages instead.)
- **Quiet hours** (default 23:30–07:30) and **Pause** (today, or until a date). Wording varies from day to day.

Notifications open the right screen when tapped (e.g. Log with Lunch selected). They can arrive up to about a
minute late.

### Set up the Worker (once, ~10 minutes)

You need Node 20+ and a free [Cloudflare account](https://dash.cloudflare.com/sign-up). From the repo:

```bash
cd worker
npm install
npx wrangler login                          # opens the browser to authorize Wrangler

# 1. Storage: creates the KV namespace and prints its id
npx wrangler kv namespace create STATE
#    → paste the printed id into wrangler.jsonc, replacing REPLACE_WITH_YOUR_KV_NAMESPACE_ID

# 2. Push keys: prints a private key (a JSON line); paste it when asked
npm run vapid
npx wrangler secret put VAPID_PRIVATE_JWK

# 3. Shared secret: any long random string; you'll paste the same one into the app
openssl rand -base64 24                      # or make one up
npx wrangler secret put SHARED_SECRET

# 4. Deploy: prints your Worker URL, e.g. https://gym-fuel-push.<you>.workers.dev
npx wrangler deploy
```

If your repo isn't `gym-fuel` on your own GitHub Pages, change `VAPID_SUBJECT` in `wrangler.jsonc` to your app's URL.

### Turn reminders on (on the iPhone)

1. Open Gym Fuel **from the Home Screen** (push doesn't work in a Safari tab). You need iOS 16.4+.
2. **Settings → Reminders**: paste the Worker URL and the shared secret, then tap **Save and check**. You should see
   "Connected ✓".
3. Tap **Enable notifications**, then **Allow**. iOS only asks after a tap, and only once. If you tapped *Don't Allow*,
   turn notifications back on in iPhone Settings → Notifications → Gym Fuel.
4. Tap **Send test**. Within a few seconds you get "Gym Fuel ✓ … your phone filled this in: N kcal left today".
5. Set your **gym schedule**, adjust times, and choose whether to **skip reminders you don't need**. Changes sync to the
   Worker automatically while the app is open.

### Costs and limits (Cloudflare free plan)

The per-minute cron is ~1,440 runs and KV reads a day (limit 100,000). KV writes happen only when you change settings
or log food with skipping on, roughly 10–30 a day (limit 1,000). Sending a push takes a few milliseconds of CPU
(limit 10 ms per run).

### Develop and test the Worker

```bash
cd worker
npm test            # Web Push encryption checked against the reference decryptor (http_ece), VAPID, schedule rules
npm run check       # TypeScript
npm run dev         # local Worker with a fake KV; needs a .dev.vars file with SHARED_SECRET and VAPID_PRIVATE_JWK
npx wrangler tail   # live logs from the deployed Worker ("push lunch → web.push.apple.com: 201", "skip lunch: …")
```

The schedule logic (`src/push/schedule.ts`) is shared by the app (Reminders page preview) and the Worker, so the
preview shows exactly what the Worker will send.

## Backup and restore

All data lives only on your phone, and iOS can clear a web app's storage (low disk space, removing the app from the Home Screen). **Export a backup weekly.** Today shows a reminder when the last backup is 7+ days old.

- **Settings → Backup → Export backup (JSON)**: on iPhone this opens the share sheet. Choose **Save to Files** (e.g. iCloud Drive), AirDrop it, or send it to yourself. The file is `gym-fuel-backup-YYYY-MM-DD.json`.
- **Export meal log (CSV)**: one row per logged item with kcal/protein/carbs/fat, for Excel or Google Sheets.
- **Restore from backup…**: pick a backup file, check the summary, then tap twice to confirm. It **replaces** everything on the phone.
- Your **Gemini API key** and **Worker secret** are never written to backup files, and a restore keeps the ones already on the phone. After restoring on a new phone, enter them again in Settings.
- **Persistent storage** (also in the Backup card) asks the browser not to clear the app's data on its own. iOS may still refuse, so backups remain the real safety net.
