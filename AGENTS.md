<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

## Architecture
- Personal lifetime statistics live in browser-safe statistics.ts, keyed by run and weapon instance; cloud.ts merges these records before snapshot writes and restores. Why: resumed runs and repeated pickups must not duplicate totals, and counters survive account backup.
- Weapon damage examples use weapon-guide.ts with the live weapon and combo tables and explicit neutral-hit assumptions. Why: wiki damage stays tied to playable weapon rules without promising exact encounter outcomes.
- Google accounts (Lovable Cloud) own cloud progress: `cloud-save.ts` holds pure sync/ranking rules, `cloud.ts` mirrors every `ars_anima_*` localStorage key to `cloud_saves` (newer stamp wins) and publishes finished runs (title, class/subclass, gear) to public `runs`. Why: the game stays local-first and playable signed-out while progress follows the account.
- Chronicles use a local event archive with replaceable storage; AI titles decorate verified local deeds only. Why: offline history and combat balance stay independent.
- Encounter proposals use a separate AI SDK Responses server function and validated region pools/synergy IDs; they never spawn enemies or alter equipment. Why: suggestions stay faithful to playable mechanics without modifying the run.
- The game simulation and first-person raycaster remain in src/game/engine.ts; sprite-world.ts uses Three.js for non-first-person world geometry and the supplied sprite atlas, called by the existing GameView frame loop. Why: volumetric cameras reuse live rules, controls and assets without a second simulation.
- Route `/` uses `ssr: false` (game touches window/canvas); dev hook `window.__game` exposes the live Game.
- AI quest calls use a server function plus a server-only `@lovable.dev/ai-gateway` Responses helper with a strict JSON schema; validate objectives against engine events and fall back to a local procedural quest on failure. Why: keeps lore prompts and keys off the browser and the demo playable offline.
- Weapon advisor provider-denial pause is held in server memory (no database). Why: the project runs without Lovable Cloud; enable Cloud if the pause must survive restarts.
- Subdirectories have their own `AGENTS.md`; read it before changing files there.
- Difficulty presets and dynamic challenge adaptation live in browser-safe `difficulty.ts` (tested in `difficulty.test.ts`); engine reads `chal` multipliers. Why: one tested place for challenge scaling.
- Startup and zone streaming live in `asset-loader.ts`: GameView shows the boot screen until required textures are downloaded, decoded and validated; region walls stream by `zonePlan` (active + neighbours, far zones released). Why: no incomplete scene on start and fewer hitches when changing zones.
- Light theme and RGB mode are classes on `<html>` (`theme-light`, `rgb-mode`) set by `DisplayToggles.tsx` and stored in localStorage. Why: purely presentational, no rule changes.
- Weapon forge variants live in browser-safe `weapon-forge.ts`: makeWeapon clones the base table entry and applies at most one variant, never mutating `WEAPONS`. Why: shared tables stay stable for wiki/balance while drops get thousands of combinations.
- Fullscreen helpers live in `fullscreen.ts`; GameView enters fullscreen on the first switch to play and re-requests pointer lock on every return to play. Why: browsers require a recent user gesture, which the start/close click provides.
- Per-floor world averages come from the public `floor_averages()` SQL function over `runs`. Why: result cards compare against all published runs without downloading them.
- Per-floor rankings (`floorRankings` in cloud-save.ts) and profile summary are pure and tested in rankings.test.ts; `watchRuns` subscribes to realtime inserts on `runs`. Found weapons/inscriptions persist in browser-safe `armory.ts` (`ars_anima_armory_v1`, synced via cloud). Why: live boards without polling, profile works offline.
- English UI uses `AutoTranslate` (DOM text swap from the dictionary `i18n-en.json`, rules in `auto-translate.ts`) around menus/overlays, not the live HUD. Why: hundreds of Spanish strings live inline in JSX; one dictionary translates them without rewriting every panel.
- Chronicle persistence is throttled for frequent combat events and caps live/stored events (`STORED_EVENTS`, `LIVE_EVENTS` in chronicles.ts); totals stay in `stats`. Why: writing the full archive on every hit grew memory without bound and froze long runs.
- `playthrough-floor1.test.ts` plays floor 1 with real inputs only (no teleports or stat edits) up to the portal and floor 2. Why: guards the full expedition loop end to end.
- Combat dialogue is explicitly requested from statistics with recent verified events; streamed SDK calls share durable combat_ai_status denial state, and floor recaps offer an optional AI narrative. Why: avoid billed page-load fan-outs and keep refusals terminal.
- Non-first-person cameras move the player along `Game.viewBasis` (screen forward/right written by sprite-world.ts each frame); first person keeps aim-relative movement. Why: stick/keys must match what the player sees.
- WorldEffects sanitizes NaN/Inf before bloom. Why: one bad pixel blacked out the whole alternate-camera frame.
- 3D view point lights never toggle visible (unused = intensity 0); the 3D view falls back to the 2D renderer on WebGL context loss. Why: changing the light count recompiles every shader, causing combat freezes on PC.
- Starting gear uses `starterStats` (weapon-forge.ts, tested in starter-gear.test.ts): class weapon type, rarity 0, no variant/inscriptions, stats rolled from the base. Why: runs start low-level but not identical.
- Live enemy limits live in browser-safe `enemy-cap.ts` (tested), enforced in `Game.spawn` for everything except the boss. Why: keeps screens from saturating without touching event logic.
- Custom gamepad bindings live in browser-safe `pad-mapping.ts` (`ars_anima_padmap_v1`, tested); GameView reads `loadPadMap()`, AI proposals are validated by `validateProposal` (one action per button, Start/Select fixed). Why: no button ever does two things.
- This project was imported from an earlier Lovable project; schema changes go through the Cloud migration tool (files in `drizzle/migrations/`) and media goes through `lovable-assets` pointers owned by this project. Why: old asset pointers and database belonged to the previous project.
- Online multiplayer: rooms run on Cloudflare Durable Objects (`cloudflare-server/`, one `GameRoom` per room, `RoomDirectory` for the public list) executing `src/game/net/sim.ts`; the client picks `net/cf-transport.ts` when `/health` says `kind: "cf"` and keeps the Colyseus server (`multiplayer-server/`) as fallback. Clients only send inputs/whitelisted RPCs; results reach Lovable Cloud only through `/api/public/mp/*` guarded by `MP_SERVER_SECRET`. Why: free hosting with an authoritative server, without rewriting game rules.
- PvP hit detection lives in browser-safe `src/game/net/hitbox.ts` (tested): bodies are cylinders, shots are swept segments, and the server accepts a hit on the current position or the one ~120 ms back (`PosHistory`). Why: no tunnelling and hits match what the attacker saw despite latency.
- Online latency: Cloudflare rooms send position packets every tick (20 Hz), clients send input at 20 Hz and flush a freshly pressed action immediately; interpolation delay 75 ms. Why: lower perceived ping; the Cloudflare worker must be redeployed for server-side changes.
- HUD secondary info uses the `hud-detail` class, shown only on large pointer screens. Why: keeps phones/small windows readable without removing information on PC.
- Windows desktop build: Electron launcher in `electron/` (bundled build served on 127.0.0.1); staging rewrites asset-pointer URLs to `public/sprites/atlas.png` and `public/audio/bell.mp3` so it runs offline. Why: Tauri workflow needs GitHub Actions; this one builds in the sandbox.
