# 👑 King's Cup — by Way More Games

**The classic party game, made easy.** A mobile-first party web app — one person hosts, friends scan a QR code or type a 4-letter room code, and everyone plays from their own phone. No accounts, no passwords, just vibes.

**Live:** https://kings-cup.imaginewaymore.workers.dev

## Deploying to Cloudflare (the main deploy path)

```bash
npm run deploy:cf
```

One command: builds the client and pushes everything to Cloudflare Workers — same flow as the other Way More games. No GitHub involved, no dashboard clicking, **always-on for free** (no sleep, no cold starts). Requires being logged in once via `npx wrangler login`.

Rooms run as **Durable Objects** (one per room code) with real WebSockets — see [wrangler.jsonc](wrangler.jsonc). Unlike the Next.js games there's no D1 database: King's Cup rooms are ephemeral, so Durable Object storage covers persistence, and rooms garbage-collect after 6 idle hours. Game rules live in [server/roomLogic.js](server/roomLogic.js), shared verbatim between this backend and the Node server below.

## Quick start

```bash
npm install
npm run dev        # dev mode: WebSocket server (:3004) + Vite (:5173)
```

Open http://localhost:5173. The QR code and invite link automatically use your Mac's LAN IP (e.g. `http://10.0.0.3:5173/?join=CODE`), so friends on the **same Wi-Fi** can scan and join even while you browse on localhost.

**If friends can't join:**
- They must be on the same Wi-Fi network as the host machine (guest networks often isolate devices).
- macOS may prompt to allow "node" incoming connections the first time — click Allow (System Settings → Network → Firewall).
- Joining from anywhere (cell data, other networks) requires deploying the app — see below.

### Party mode — public URL, no signup 🎉

```bash
npm run party
```

Builds the app, starts the game server, and opens a **free Cloudflare tunnel** — the terminal prints a public `https://….trycloudflare.com` URL anyone can join from anywhere (cell data included). No account needed. Keep the terminal open and your Mac awake while playing (`caffeinate` helps). The URL changes each time you restart.

The tunnel binary lives at `bin/cloudflared` (downloaded from Cloudflare's official releases).

### Permanent hosting (your Mac can sleep)

```bash
npm run build      # builds the client into dist/
npm start          # one server on :3004 serves the app + WebSockets
```

One Node server does everything — static client, HTTP API, WebSockets. Rooms are in-memory: run **exactly one instance**, no database needed. `PORT` is injected by the host; `/api/health` is the health-check endpoint; SIGTERM shuts down gracefully.

**Deploy to Render (free tier):**
1. Push this folder to a GitHub repo (`git init && git add -A && git commit -m "init" && git push`).
2. Render dashboard → **New + → Blueprint** → pick the repo. [render.yaml](render.yaml) configures build, start, and health check automatically.
3. Open `https://<name>.onrender.com` — host a game, friends join from anywhere.

Free tier sleeps after ~15 min idle (first visit takes ~40 s to wake); Starter ($7/mo) is always-on. **Railway** ($5/mo) works the same way via [railway.json](railway.json): New Project → Deploy from GitHub repo.

A deploy or restart clears live rooms — ship between parties.

### PWA — Add to Home Screen

Once deployed on HTTPS, the app is installable: Android prompts automatically; on iOS use Share → **Add to Home Screen** for a full-screen app with the Cup Chaos icon. Manifest, icons, and service worker live in [public/](public).

See [ROADMAP.md](ROADMAP.md) for the full path: permanent server → PWA → Capacitor iOS wrapper → TestFlight → App Store.

## How it works

- **Server** ([server/index.js](server/index.js)) — Express + `ws`. Holds all rooms in memory, owns the game state (deck, turns, rules), validates every action, and broadcasts the full room state to all connected phones after each change.
- **Client** ([src/](src)) — React + Vite + Tailwind v4. One WebSocket connection per player ([src/lib/useGame.js](src/lib/useGame.js)) with auto-reconnect and session restore (refresh your phone mid-game and you're still in).
- **Identity** — a random UUID in `localStorage`. No login. Kick a player and their UUID is out.

## Game flow

Age/safety gate → Home → Host (name + mode) or Join (code + name) → Lobby (QR, invite link, rule editor, ready checks) → Game (synced turns, card flips, confetti on Kings, big FINAL KING moment) → End screen (stats, play again).

## Rule presets

Classic 👑 · Wild Party 🔥 · Funny Challenges 🤪 · Clean Mode ✨ (zero alcohol) · Couples/Friends 💜 — plus a full rule editor (host only, before the game starts) that can save a **Custom Deck** to the host's phone. Locked "coming soon" packs (College, Dare, Truth, Themes) are placeholders for future premium packs.

## Testing multiplayer locally

Player identity is per-browser (`localStorage`), so use a normal window + an incognito window (or a second device) to simulate two players.

## Stack

React 19 · Vite 6 · Tailwind CSS 4 · Express · ws · qrcode.react · canvas-confetti
