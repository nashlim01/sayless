# Say Less

A fill-in-the-blank party game (Cards Against Humanity-style). Two ways to play:

- **Local pass-and-play** (`index.html`) — one device, passed around the table. No install, no server.
- **Online multiplayer** (`online.html`) — a shareable room link, up to 4 players (including host), each on their own device.

## Local pass-and-play

Just open `index.html` in any browser.

1. Add 3+ players.
2. Toggle which packs you want (Base, Internet Brainrot, Corporate Cringe, Malaysia Local, Meme Machine are on by default). After Dark (18+) is off by default.
3. Pick a win condition: first to 7 Aura Points, or a fixed number of rounds.
4. Start Game. Pass the device around as prompted — each screen tells you who to hand it to next, and hides other players' hands until they tap through.

### Round loop
- Judge draws 3 face-down Vibe Cards and taps one to flip/reveal it (the other two go back into the deck).
- Device passes to each other player in turn — they secretly pick 1 Reply Card (or 2, in order, for "Double Trouble" prompts) from their hand of 10.
- Device passes back to the judge, who reads all the filled-in submissions and taps the funniest one.
- Winner scores 1 Aura Point, hands refill to 10, judge role passes to the next player.

Blank "Say Less" cards let a player write their own answer. Meme Vibe Cards restrict answers to Meme Machine cards only (capped at 5 options, borrowing extra ones from the deck if your hand's short on them).

## Online multiplayer

Open `online.html`, enter your name, and either **Create Room** (pick packs + win condition, get a room code/link to share) or **Join Room** with a code. Once 3-4 players are in the lobby, the host starts the game. From there every player just plays from their own device — no passing anything. The room link looks like `https://your-site.netlify.app/online.html?room=ABCD2E` and prefills the join code for whoever opens it.

Runs on **Netlify Functions + Netlify Blobs** (a free serverless key-value store) — no separate database account needed. Clients poll the room state every ~1.5s and only ever see what's relevant to their role (their own hand stays private; the judge doesn't see who submitted what; non-judges don't see submissions until the round resolves).

**Known limitation:** Blobs has no transactions, so this isn't airtight against a true simultaneous double-write — a non-issue in practice for a small turn-based game polled this frequently, but worth knowing.

### Local dev for online mode

```
npm install
npx netlify dev
```

This serves both the static pages and the Netlify Functions together (default `http://localhost:8888`).

### Deploying

1. Push this repo to GitHub (already done if you're reading this from the repo).
2. In the [Netlify dashboard](https://app.netlify.com/): **Add new site → Import an existing project**, point it at this repo. Build settings are already in `netlify.toml` — no build command needed, it's static + functions.
3. In that site's **Site settings → Environment variables**, add `GIPHY_API_KEY` (see below) if you want real GIFs. Redeploy after adding it.
4. Your `*.netlify.app` URL is what makes room links actually work for friends over the internet.

## Meme Machine pack (GIF cards)

This pack's Reply Cards reference famous memes (Distracted Boyfriend, Surprised Pikachu, Drake, This Is Fine, etc). Out of the box they render as styled text/emoji cards — no setup, works offline.

For real animated GIFs: grab a free API key at [developers.giphy.com](https://developers.giphy.com/) (~2 minutes, no cost), then either:
- **Local dev:** copy `.env.example` to `.env` and fill in `GIPHY_API_KEY=...`, then run via `netlify dev`.
- **Deployed:** add `GIPHY_API_KEY` as an environment variable in the Netlify dashboard.

The key is only ever read server-side by `netlify/functions/gif-search.js` — it's never sent to the browser, never committed to git. The client just calls `/.netlify/functions/gif-search?q=...` and gets back a URL (or `null`, which falls back to the text/emoji card).

## Background music

Both modes play a looping background track with a speaker toggle (top-right corner, on every screen) to mute/unmute — the preference is remembered across reloads and between the two modes. Browsers block audio-with-sound until the player has interacted with the page at least once; the music starts automatically on that first click/tap if it's not muted.

## Not built yet (house rule variants, from the design doc)

- Rando Cardrissian, Aura Multiplier Round, Packs Roulette, Silent Judge — see `~/Downloads/say-less-game-design.md` for the full design doc.
- Room cleanup/expiry for old online-mode rooms (Blobs just accumulates them — fine for a hobby project, not built for scale).

## Files

- `index.html` / `game.js` — local pass-and-play client
- `online.html` / `online.js` — online multiplayer client (polling + room API calls)
- `style.css` — shared styling for both modes
- `cards.js` — pack data (Vibe + Reply cards) + deck-building; dual-exported so both the browser and the Netlify functions can use it
- `shared/gameLogic.js` — deck/hand rules (draws, Meme-card restriction/cap/borrow, win condition) shared by local mode and the online server, so the two never drift apart
- `netlify/functions/room.js` — online room lifecycle (create/join/state/actions), backed by Netlify Blobs
- `netlify/functions/gif-search.js` — Giphy proxy, keeps the API key server-side
- `netlify.toml`, `package.json` — Netlify Functions config + dependencies (`@netlify/blobs`)
- `music.js`, `assets/audio/` — background music + mute toggle, shared by both modes
