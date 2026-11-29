# Planetfall development guide

## Controls

Keyboard, mouse, and standard gamepads are supported. **How to play** and the HUD show the active family's controls, including supported custom bindings.

| Classic action | Keyboard and mouse | Gamepad |
| --- | --- | --- |
| Move / camera | `WASD` / mouse | Left / right stick |
| Jump | `Space` | `A` |
| Burst / cancel | `Shift` / `Esc` | `B` |
| Launch, shove, or jam | `E` | `X` |
| Fire cannon / grapple | Left / right click | `RT` / `LT` |
| Repair | `R` | `RB` |
| Switch cannon weapon | `Q` | `Y` |
| Cycle targets | Mouse wheel | `LB` / `RB` |
| Emote selector | Hold `V` + move | Hold D-pad up + left stick |
| Expand player board | Hold `Tab` | Hold View |
| Match menu | `Esc` | Menu |

Nearby structure prompts show available Scrap utilities. Use `E` / `X` for shields or cannon overcharge, and `R` / `RB` at a launch pad for a launch boost. Aim at a nearby astronaut before grappling to create a short player tether.

PlanetRoyale adds sprint (`Shift` / `B`), slide (`Ctrl` / right-stick click), inventory slots (`1–5` / `Y`), reload (`R` / `RB`), and tactical map (`M` / D-pad down). Jump from the Starliner with `Space` / `A`; Ion Wings deploy automatically near the island.

PlanetRun uses `Space` to jump and `Shift` to dive. PlanetGun uses left click to fire, right click to aim, `R` to reload, and `1` / `2` to select weapons. Mode-specific equipment, abilities, and interactions appear in the HUD.

## Run locally

Requires **Node.js 22.x** and **npm 10 or newer**. Run commands from the repository root.

```bash
npm ci
npm run dev
```

Open the address printed by Vite (normally `http://localhost:5173`). The website is at `/` and the game is at `/play/`. The command builds the shared workspace and runs the shared watcher, authoritative server, and client together.

Build all three workspaces and run the production server:

```bash
npm run build
npm start
```

Serve `client/dist` separately as a static site, with `VITE_SERVER_URL` set to the server's public origin at client build time. `npm start` runs the multiplayer server; the hosting guide covers the complete client/server setup.

For the Windows desktop app and installer, run these commands after the root `npm ci`:

```bash
npm run desktop:install
npm run desktop:stage
npm run desktop:dev
npm run desktop:test
npm run desktop:dist
```

`desktop:stage` builds the offline assets for local desktop development. `desktop:dist` stages them again and writes the Windows NSIS installer, portable executable and SHA-256 checksums to the versioned folder under `dist-desktop/`. [Desktop packaging and validation](../desktop/README.md)

## Architecture and hosting

Planetfall is a TypeScript npm workspace:

| Area | Responsibility |
| --- | --- |
| `client/` | Vite browser app, Three.js rendering, Rapier integration, input, prediction, and UI |
| `server/` | Express and Socket.IO service; authoritative rooms, physics, match results, progression, and purchases |
| `shared/` | Shared contracts, types, balance rules, maps, and progression definitions |
| `desktop/` | Electron launcher, local game worker, online guest shell, and Windows packaging |

The browser client is hosted on **Cloudflare Pages** and connects to the authoritative **Render** server. Active rooms and presence live in one server process. Durable profile progression uses **PostgreSQL**, with server-validated transactions and operation receipts for saved rewards and purchases. Optional browser Google accounts use Neon Managed Auth and the account proxy.

For your own deployment, configure `VITE_SERVER_URL` for the client, `CLIENT_ORIGIN` for the server, and a restricted server-only `DATABASE_URL`. Prepare the database with the explicit migration procedure before starting the service. Development without PostgreSQL uses a local profile file; an ephemeral hosted filesystem cannot provide durable saves.

Follow [deployment settings](DEPLOYMENT.md), [profile storage and migrations](PLAYER_PROFILES.md), and the [production cutover runbook](RELEASE_CUTOVER.md). Database credentials and migration-owner credentials must never enter a client build.

## Validation

```bash
npm run typecheck
npm run build
npm test
npx playwright install chromium
npm run test:e2e
```

Focused browser suites are also available:

```bash
npm run test:e2e:experience
npm run test:e2e:career-accounts
npx playwright test --config playwright.site.config.js
```

CI runs install, typecheck, build, and unit/integration tests on pushes and pull requests to `main`. The standard browser suite runs locally on dedicated ports 15173 and 13000. Hosted checks use a separate production configuration; local tests alone do not establish production account or database readiness.

## Current limits

- PlanetRoyale, PlanetRun, and PlanetGun display a work-in-progress notice. Their gameplay, balance, and presentation continue to evolve.
- Rooms disappear when the server restarts. The current deployment uses a single authoritative instance; room state and presence are not shared across multiple instances.
- A sleeping Free Render service can take roughly a minute to wake. Match availability depends on the online server and the players currently connected.
- Saved progress requires working durable storage. Uncommitted rewards queued during a database outage can be lost if the server is forcibly stopped; see the persistence runbook.
- Desktop online play uses a guest account. Windows packages are unsigned and update manually. Mobile and touch play are outside the supported release targets.
