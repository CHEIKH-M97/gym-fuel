# Gym Fuel

A personal meal and macro tracker for iPhone, built as a web app (PWA) that you install from Safari. It's made for
body recomposition: daily calorie and protein targets, training vs rest days, quick logging, an AI coach that knows
Tunisian food, barcode scanning and smart gym-aware reminders.

**Your meal data never leaves your phone.** It lives in the app's own storage (IndexedDB). The AI coach and the
reminders are optional, and they send only what's listed under [Privacy](#privacy).

## Contents

- [Features](#features)
- [Privacy](#privacy)
- [Setup from zero](#setup-from-zero): [1. Deploy](#1-deploy-to-github-pages) ·
  [2. Install on iPhone](#2-install-on-iphone) · [3. First run](#3-first-run) · [4. AI coach](#4-ai-coach-optional) ·
  [5. Reminders](#5-reminders-optional)
- [Using the app](#using-the-app)
- [Backup and restore](#backup-and-restore)
- [Updating](#updating)
- [Troubleshooting](#troubleshooting)
- [Costs and limits](#costs-and-limits)
- [Development](#development)

## Features

| Screen | What it does |
|---|---|
| **Today** | Calories ring (left/over), protein, carbs and fat bars, **Training/Rest** switch, meals grouped by type, tap an entry to edit or delete it, ★ to save a meal as a favorite, protein-streak badge, weekly backup reminder |
| **Log** | Four ways to log: **quick pick** (search, Recent with your last quantity, all foods A–Z), **favorites** (one tap logs a whole meal), **barcode scan** (Open Food Facts), **AI from text or a photo** (via the Coach). Includes **20 Tunisian dishes** with light, normal and rich versions. Create, edit and delete your own foods. |
| **History** | 7- or 30-day charts of calories and protein against target, averages, a day list. Open any day to see or edit it, or add food to a past day. |
| **Coach** | Chat with a Gemini-powered coach. Describe or photograph a meal → it proposes an editable **log card** → nothing is logged until you tap **Log it**. It asks one quick question when it matters (oil, bread, how much of the pot) and remembers your corrections. One-tap *What should I eat?*, *Plan my day*, *Summarize today*. |
| **Settings** | Calorie and macro targets for training and rest days, AI key and model, **Reminders** (gym schedule, meal reminders, smart nudges), backup/restore/CSV export, app version |

Also included: works **offline** (everything except the coach, barcode lookups and reminders), dark theme,
Africa/Tunis time, and seed data on first launch (40 foods, 20 Tunisian dishes, a sample log for 1–6 Dec 2026, and 3 favorites).

## Privacy

| Data | Where it is | Sent anywhere? |
|---|---|---|
| Foods, meal log, favorites, targets, history | Phone only (IndexedDB) | No (except what you choose to put in a backup file) |
| Gemini API key | Phone only | Only to Google's Gemini API, with each coach request. Never in backups. |
| Coach messages | Phone (chat history) | To Gemini when you use the Coach: your message/photo, targets, today's log, last 7 days' totals, food library, dishes you corrected. `store: false`, so Google keeps no conversation. On the free tier Google may use prompts to improve its products. |
| Barcode | Phone | The barcode number goes to Open Food Facts for new products only |
| Reminder schedule, gym routine, push address | Phone + **your own** Cloudflare Worker | Worker only |
| Today's meal checkmarks (e.g. lunch ✓, protein ✗) | Phone + your Worker, **only if** *Skip reminders you don't need* is on | Worker only. No foods, no amounts. |
| Worker shared secret | Phone + your Worker | Never in backups |

## Setup from zero

You need: a GitHub account, an iPhone with iOS 16.4+, Node 22.12+ (Node 24 recommended) and git on your computer.
Optional: a Google account (AI coach) and a free Cloudflare account (reminders).

### 1. Deploy to GitHub Pages

1. Create an **empty** repository on GitHub, e.g. `gym-fuel`. Public works on every plan.
2. Push this project to it:

   ```bash
   git clone <this repo> gym-fuel && cd gym-fuel      # or use your existing copy
   git remote set-url origin git@github.com:<you>/gym-fuel.git
   git push -u origin main
   ```

3. On GitHub: **Settings → Pages → Build and deployment → Source: GitHub Actions**.
4. Open the **Actions** tab. If the first run failed because Pages wasn't enabled yet, click **Re-run all jobs**.
5. The app is at `https://<you>.github.io/gym-fuel/`.

The workflow (`.github/workflows/deploy.yml`) builds with Node 24 and sets the base path from the repository name,
so any repo name works. A repo named `<you>.github.io` is served at the root. Every push to `main` redeploys in
about a minute.

### 2. Install on iPhone

1. Open the app's URL in **Safari**.
2. Tap **Share → Add to Home Screen → Add**.
3. Always open **Gym Fuel from the Home Screen**. It runs full screen and offline, and it has its own storage,
   separate from Safari's: anything you add in a Safari tab doesn't appear in the installed app.

### 3. First run

1. The app opens on **Today** with seed data: a food library, a sample log for 1–6 Dec 2026 (see History) and three
   favorites.
2. **Settings → Daily targets**: check your calorie, protein, carbs and fat targets for training and rest days. Calories
   are their own target; the hint shows what your macros add up to (4·P + 4·C + 9·F).
3. **Settings → Backup**: check that *Persistent storage* says **granted**. If not, tap **Ask again**. Granted storage is
   less likely to be cleared by iOS.
4. Log something from the **Log** tab.

### 4. AI coach (optional)

1. Open [Google AI Studio → API keys](https://aistudio.google.com/apikey), sign in and create a key. The free tier is enough.
2. In the app: **Settings → AI coach**, paste the key, then tap **Save and test**. You should see "Connected to gemini-3.8-flash ✓".

**Model:** leave it empty to use `gemini-3.8-flash`, the stable Flash model as of Dec 2026. If Google is overloaded
or you hit limits, the chat offers **Use lighter model** (`gemini-3.5-flash-lite`). You can type any model id, e.g.
`gemini-flash-latest` (always the newest Flash). Current ids: <https://ai.google.dev/gemini-api/docs/models>.

The app calls Gemini's Interactions API directly from the phone; there is no server in between. To add another
provider later (Groq, Claude), implement `AiProvider` in `src/ai/types.ts` and return it from `getProvider()` in
`src/ai/index.ts`.

### 5. Reminders (optional)

iOS can't schedule notifications for a web app on its own, so a small **Cloudflare Worker on your own free account**
sends them as Web Push messages through Apple's push service:

```
Worker cron (every minute) ──push──▶ Apple Push Service ──▶ iPhone ──▶ Gym Fuel service worker ──▶ notification
```

The Worker decides **when** (your schedule, gym days, Africa/Tunis time). Your phone decides **what it says**: when
a reminder arrives, the app's service worker fills in numbers from your local data, e.g. *"Post-gym 🍗 You're at
92 / 160 g protein: 68 g to go"*.

#### 5a. Deploy the Worker (once, about 10 minutes)

```bash
cd worker
npm install
npx wrangler login                    # browser: sign in to Cloudflare (or sign up), then click Allow

npx wrangler kv namespace create STATE
# → put the printed id into wrangler.jsonc ("kv_namespaces" → "id")

npm run vapid                         # prints a private key: one JSON line
npx wrangler secret put VAPID_PRIVATE_JWK          # paste that line

node -e "console.log(require('crypto').randomBytes(24).toString('base64url'))"   # a random shared secret
npx wrangler secret put SHARED_SECRET              # paste it, and keep it for the app

npx wrangler deploy                   # prints the Worker URL, e.g. https://gym-fuel-push.<subdomain>.workers.dev
```

- If you deploy your own copy, **use your own KV id**: the one in `wrangler.jsonc` belongs to the original author's
  account.
- If your app isn't at `https://cheikh-m97.github.io/gym-fuel/`, change `VAPID_SUBJECT` in `wrangler.jsonc` to your
  app's URL.
- On a new Cloudflare account, `wrangler deploy` registers a `workers.dev` subdomain for you. You can rename it in the
  Cloudflare dashboard → Workers → Subdomain.

#### 5b. Turn reminders on (iPhone)

1. Open Gym Fuel **from the Home Screen** (push doesn't work in a Safari tab).
2. **Settings → Reminders**: paste the Worker URL and the shared secret, then tap **Save and check**. You should see "Connected ✓".
3. Tap **Enable notifications → Allow**. iOS only asks after a tap.
4. Tap **Send test**. Within seconds you should get *"Gym Fuel ✓ Reminders work, and your phone filled this in: N kcal
   left today"*. Under the buttons, *"Last reminder handled by the app: … · personalized ✓"* confirms the phone
   added the numbers.
5. Turn on **Gym schedule**: set your days, session time, length and split rotation (e.g. `Push, Pull, Legs`), then
   pick today's or the next session's split.
6. Adjust reminder times, quiet hours and **Skip reminders you don't need**. Changes sync to the Worker automatically
   while the app is open. The **Today** card at the top previews exactly what will be sent today.

#### The reminders

| Reminder | Default | Notes |
|---|---|---|
| Morning brief | 08:00 | *"Pull day 🏋️ Gym at 18:00"* or *"Rest day 😌"*, plus today's targets |
| Breakfast | 09:30, off | Skipped if breakfast is logged |
| Lunch | 13:00 | Skipped if lunch is logged |
| Log check | 16:00 | Only if nothing is logged since breakfast |
| Pre-gym fuel | 90 min before gym | Gym days only; carbs left today; skipped if a pre-gym meal is logged |
| Time to go | 20 min before gym | *"Legs day. Time to go 💪"* |
| Post-gym | When the session ends | Protein to go; skipped if a post-gym meal is logged |
| Dinner | 20:30 | Skipped if dinner is logged |
| Protein check | 21:00 | Only if the protein target isn't hit |
| Day check | 22:30 | Totals vs targets |
| Weekly backup | Sunday 20:00 | Days since the last backup + a week recap |

"Skipped if…" needs **Skip reminders you don't need** on. Without it, every reminder is sent, and the phone rewrites
it (e.g. *"Lunch logged ✓ 1,350 kcal left"*). Quiet hours default to 23:30–07:30. **Pause** stops reminders for today
or until a date. Gym days also set **Training** on Today automatically (other days: **Rest**), and you can still
switch by hand. Skipped a session? Set the next split on the Reminders page and the rotation follows.

## Using the app

- **Logging fast:** the Log tab pre-selects the meal from the time of day. **Recent** remembers your last quantity.
  **Favorites** log a whole meal in one tap. On Today, ★ next to a meal saves it as a favorite.
- **Quantities are servings:** each food has a serving (`1 egg`, `100 g`, `1 plate`). 1.5 × `100 g` = 150 g.
- **Calories:** a food's kcal is 4·P + 4·C + 9·F unless it has its own value (barcode foods use the label's kcal).
- **Editing history:** past entries keep the macros they were logged with, so editing a food later doesn't rewrite history.
- **Barcode:** Log → barcode icon. Known products open straight from your library (works offline). New ones are
  looked up on Open Food Facts; check the per-100 g values, pick a serving (100 g, the product's serving, or any
  grams) and save. Not found or offline: type the label values; the barcode is still saved for next time. If the
  camera won't focus, type the number under the barcode.
- **Tunisian dishes:** Log → **Tunisian dishes** (or search). Pick **Light**, **Normal** or **Rich** depending on the oil,
  meat and plate size, and add bread if you had some. They're estimates: edit the food once (✎) to match your home
  cooking, and all three versions follow.
- **Coach:** describe a meal (*"2 eggs and a tabouna sandwich with tuna"*) or tap 📷 for a photo. Check the card: change
  the meal, tap an item to fix the portion or macros, tick *Also save new items to My foods* if you'll eat it again,
  then **Log it**. **Undo** on the card removes what it logged. Follow-ups work (*"it was more like 200 g rice"*):
  the new card replaces the old one, even if it was already logged. **It may ask one question** with tappable answers.
  **Home cooking:** list what went into the pot and how much of it you ate (*"a quarter"*). **Memory:** fix a dish's macros
  on a card and log it, and the coach starts from your numbers next time (Settings → AI coach → *What the coach
  remembers*).
  **New chat** clears the history.
- **Past days:** History → tap a day → edit entries, switch training/rest, or **Add food to <day>**.

## Backup and restore

iOS can clear a web app's storage (low disk space, or removing the app from the Home Screen). **Export a backup
every week.** Today shows a reminder after 7 days, and the Sunday reminder includes it too.

- **Settings → Backup → Export backup (JSON):** opens the share sheet. Choose **Save to Files** (e.g. iCloud Drive).
  The file is `gym-fuel-backup-YYYY-MM-DD.json`.
- **Export meal log (CSV):** one row per item with kcal/protein/carbs/fat, for Excel or Google Sheets.
- **Restore from backup…:** pick a file, check the summary, then confirm twice. It **replaces** everything on the phone.
- Backups contain foods, entries, favorites, day types, targets, reminder settings and what the coach remembers. They never contain the Gemini key,
  the Worker secret or the coach chat. A restore keeps the ones already on the phone, so on a new phone enter them
  again in Settings.

**Moving to a new phone:** export on the old phone, install the app on the new one (step 2), restore, re-enter the
Gemini key, then Settings → Reminders → Save and check → Enable notifications.

## Updating

Every push to `main` redeploys the app. The installed app checks hourly and when opened, and shows **"A new version
is available → Update"**. Settings → Version shows the running build (`1.5.0+<commit>`). The Worker is updated
separately with `cd worker && npx wrangler deploy`.

## Troubleshooting

| Problem | Fix |
|---|---|
| Changes don't show on the phone | Tap **Update** on the banner, or close the app from the app switcher and reopen. Check Settings → Version. |
| Coach: "Gemini is overloaded" | Google-side spikes. The app retries automatically. Tap **Use lighter model**, or try again later. |
| Coach: "rejected the API key" | Re-paste the key in Settings → AI coach. Keys from AI Studio can be revoked or restricted. |
| Coach: "free-tier limit" | Wait a minute (per-minute limit) or until tomorrow (daily quota), or switch to `gemini-3.5-flash-lite`. |
| Scanner: camera blocked | iPhone Settings → Apps → Safari → Camera → *Ask* or *Allow*, then reopen the app. Or type the number. |
| Reminders: "Notifications only work in the installed app" | Open Gym Fuel from the Home Screen, not from Safari. |
| Reminders: "rejected the secret" | The app's secret must equal the Worker's `SHARED_SECRET`. Set a new one with `npx wrangler secret put SHARED_SECRET` and paste it in the app. |
| Reminders: test arrives with generic text | Look at the *Last reminder handled by the app* line. "No reminder has reached the app's code" usually means an old app version: update the app. |
| Reminders: nothing arrives | Settings → Reminders → **Send test**. Run `cd worker && npx wrangler tail` to watch live logs (e.g. `push test → web.push.apple.com: 201`). A 404/410 means the subscription expired: tap **Turn off**, then **Enable notifications** again. Check iPhone Settings → Notifications → Gym Fuel and Focus modes. |
| `wrangler login`: "request_forbidden … CSRF" | Sign in at dash.cloudflare.com in another tab first, then run `npx wrangler login` again and click Allow. |
| `npm run dev` in `worker/` fails with SQLITE_CANTOPEN (Windows) | The path is too long. Use `npx wrangler dev --test-scheduled --persist-to C:/tmp/wstate`. |
| The app's data disappeared | Restore your latest backup (Settings → Backup), then check that Persistent storage is granted (tap **Ask again** if not). |

## Costs and limits

Everything runs on free tiers:

- **GitHub Pages:** free for public repos.
- **Gemini:** free tier with per-minute and daily limits.
- **Open Food Facts:** free; 15 product lookups per minute per user.
- **Cloudflare Workers free plan:** the per-minute cron is about 1,440 runs and KV reads a day (limit 100,000). KV
  writes happen only when settings change or you log food with skipping on, about 10–30 a day (limit 1,000). A push
  takes a few milliseconds of CPU (limit 10 ms per run).

## Development

```bash
npm install
npm run dev        # http://localhost:5173 with hot reload (service worker off in dev)
npm run build      # type-check + production build into dist/
npm run preview    # serve dist/ at http://localhost:4173 with the service worker
npm run lint       # oxlint

cd worker
npm install
npm test           # Web Push encryption (checked with the reference http_ece decryptor), VAPID, schedule rules
npm run check      # TypeScript
npm run dev        # local Worker + fake KV + cron trigger; needs worker/.dev.vars (SHARED_SECRET, VAPID_PRIVATE_JWK)
npx wrangler tail  # live logs from the deployed Worker
```

To reset a desktop browser to fresh seed data: DevTools → Application → Storage → **Clear site data**. On the iPhone,
removing the app from the Home Screen deletes its data.

### Stack

Vite 8 · React 19 · TypeScript · Tailwind CSS 4 · Dexie 4 (IndexedDB) · React Router · vite-plugin-pwa (custom
service worker, Workbox precaching) · hand-made SVG charts · `barcode-detector` (ZXing WebAssembly, self-hosted) ·
Gemini Interactions API · Open Food Facts API v3.6 · Cloudflare Workers + KV + Cron Triggers · Web Push (RFC 8291/8292
on WebCrypto, no libraries) · GitHub Actions + Pages.

### Project layout

```
src/
  app/        App shell: routes, bottom tab bar (generated from app/tabs.ts), update banner
  db/         Dexie schema and types, seed data, Tunisian dishes, settings, logging, backup, day types
  data/       Tunisian dish estimates and official Tunisian nutrition values
  features/   One folder per screen: today, log, favorites, entries, history, coach, barcode, settings, reminders
  ai/         AI provider interface, Gemini client, coach prompt/context, chat and log-card logic
  push/       Reminders: schedule logic (shared with the Worker), Worker client, background sync, notification text
  lib/        Helpers: macros, Africa/Tunis dates, history, streak, Open Food Facts, barcode decoder, image resize
  components/ Shared UI: page, sheet, quantity picker, meal picker, ring, bar chart, markdown, switch, toast
  sw.ts       Service worker: offline precache, push → personalized notification, notification taps
worker/       Cloudflare Worker: Web Push sender, API, per-minute cron (deployed separately)
public/       logo.svg: source of all generated icons and splash screens
pwa-assets.config.ts           Icon and iOS splash screen generation
.github/workflows/deploy.yml   Build and deploy to GitHub Pages on every push to main
```

### Design notes

- **Entries snapshot macros** per serving at logging time, so totals = macros × quantity, and history never changes.
- **Settings are key/value rows** with defaults in `src/db/settingsStore.ts`. The React-free part is shared with the
  service worker.
- **One schedule module** (`src/push/schedule.ts`) is used by the app (preview, day types) and the Worker (sending),
  so they can't drift apart.
- **Reminders use classic Web Push.** Apple's Declarative Web Push format was tried first, but iOS displayed those
  messages without waking the service worker, even with `mutable: true`, so the text couldn't be personalized.
- **Tunisian dishes** (`src/data/tunisianDishes.ts`) were estimated by comparing several recipes per dish. Ingredient
  values come mainly from the official Tunisian table: El Ati et al., *Table de composition des aliments tunisiens*,
  INNTA/IRD, 2007 ([record](https://www.documentation.ird.fr/hor/fdi:010041597)). They're estimates, not lab values.
  To add dishes, extend the list and raise `DISH_PACK` in `src/db/dishes.ts`.
- **Dates** are computed in Africa/Tunis with `Intl`. Today rolls over at local midnight.

### Gym tab (exercise library)

- **Exercises:** `src/data/exerciseLibrary.json` holds all 1,324 (made by `scripts/build-exercises.py` from
  [exercises-dataset](https://github.com/hasaneyldrm/exercises-dataset), text only, MIT). `src/data/picks.ts` adds full
  guides for the best ones, and `src/data/exercises.ts` holds the ones that also have a video. `src/data/library.ts`
  puts them together; only the Gym screens load it.
- **Videos** are from [wger.de](https://wger.de) by Goulart, CC BY-SA 4.0. Sources: `public/exercises/CREDITS.md`.
- Pictures are saved for offline use; videos load when you open an exercise.
- **GIFs** (Settings → Exercise GIFs) are the user's own files. They're stored only on the phone (`gifs` table) and are
  never part of this repo or of backups. Don't commit GIFs here unless their license allows it.
