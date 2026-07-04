# 🗺 Cup Chaos — Production Roadmap

Goal: from "works on my Mac" to the App Store, without rebuilding anything.
The architecture stays the same the whole way: **one Node server owns the
game state; every client (web, PWA, native wrapper) is the same React app
talking to it over a WebSocket.**

---

## Phase 1 — Web app ✅ (done)

Mobile-first web app: host/join with room code + QR, real-time turns,
rule presets, clean mode, strict turn enforcement, end-game stats.
Party mode via Cloudflare tunnel (`npm run party`) stays available for
local testing forever.

## Phase 2 — Permanent server ⏳ (ready to deploy — needs your account)

Everything in the repo is prepared: health check (`/api/health`), graceful
shutdown on SIGTERM, `render.yaml` + `railway.json`, engines pin, env vars.

**Your steps (one-time, ~15 minutes):**
1. Create a GitHub account (if needed) and an empty repo, e.g. `cup-chaos`.
2. In this folder: `git init && git add -A && git commit -m "Cup Chaos v0.1"`
   then `git remote add origin <repo-url> && git push -u origin main`.
3. **Render** (recommended, free tier): dashboard → *New + → Blueprint* →
   select the repo. `render.yaml` configures everything, including the
   health check. You get `https://cup-chaos.onrender.com`.
   - Free tier sleeps after ~15 min idle (first visitor waits ~40 s).
     Upgrade to Starter ($7/mo) for always-on before real parties.
   - **Alternative — Railway** ($5/mo hobby): *New Project → Deploy from
     GitHub repo*. `railway.json` is picked up automatically.
4. Open the URL, host a game, join from your phone on cell data. Done —
   your Mac can sleep.

**Constraint to remember:** rooms are in server memory. Run exactly ONE
instance (both config files enforce this). A deploy/restart clears live
rooms — deploy between parties, not during. If the app ever needs
multi-region scale, swap the in-memory Map for Redis — the message
protocol doesn't change.

## Phase 3 — PWA ✅ (done, activates automatically once deployed)

Manifest, icons (192/512/maskable + apple-touch), service worker
(network-first navigations, cached static assets, never touches /ws or
/api), iOS standalone meta tags, safe-area insets for notched iPhones.
On the deployed HTTPS URL: Android shows an install prompt; iOS users tap
Share → **Add to Home Screen** and get a full-screen app with the Cup
Chaos icon.

## Phase 4 — Capacitor iOS/Android wrapper

The codebase is already prepared: the client reads `VITE_SERVER_URL` at
build time, so the native app can point at the deployed server.

1. `npm i -D @capacitor/cli && npm i @capacitor/core`
2. `npx cap init "Cup Chaos" com.imaginewaymore.cupchaos --web-dir dist`
3. `VITE_SERVER_URL=https://<your-server> npm run build`
4. `npx cap add ios` (and `npx cap add android`), then `npx cap sync`
5. `npx cap open ios` → runs in Xcode simulator.
6. Native niceties (optional, later): `@capacitor/haptics` to replace
   `navigator.vibrate` (which iOS ignores), `@capacitor/share`,
   `@capacitor/barcode-scanner` for in-app QR scanning.

Requirements: a Mac with Xcode (you have one) and an Apple Developer
account ($99/yr) for device installs and everything beyond.

## Phase 5 — TestFlight

1. In Xcode: set the team + bundle id, bump the version, archive
   (Product → Archive) and upload to App Store Connect.
2. Create the app record in App Store Connect, add internal testers
   (instant) / external testers (1–2 day review).
3. Iterate: fix, rebuild (`npm run build && npx cap sync`), re-archive.

## Phase 6 — App Store release

- **Age rating:** the app must be rated 17+/18+ (alcohol references).
  Keep the age gate and the Clean Mode prominent — both help review.
- **Review risk:** Apple rejects "just a website in a wrapper"
  (guideline 4.2). Mitigate before submitting: native haptics, share
  sheet, QR scanning (Phase 4 step 6), app icon/splash — enough native
  integration to feel like an app.
- Store assets: screenshots (6.7" + 5.5"), description, privacy policy
  URL (easy: the app collects no personal data, no accounts).
- Monetization later: premium rule packs (already stubbed in the rule
  editor) map cleanly to in-app purchases via `@capacitor/purchases`
  (RevenueCat) — do this AFTER first release to keep review simple.

---

## Architecture guardrails (why this path works)

- **No accounts anywhere** — identity stays a localStorage UUID; nothing
  to migrate for native.
- **Server is the single source of truth** — clients are dumb renderers,
  so web/PWA/native can coexist in the same room on different versions.
- **Same-origin by default, `VITE_SERVER_URL` override** — the only
  config that distinguishes a web build from a native build.
