# Planetfall for Windows

Planetfall v0.3 adds **Play Offline** to the Windows x64 launcher. It starts the bundled game and a local authoritative server for solo bot matches. You can choose it on the first launch with the internet disconnected. **Play Online** opens the hosted game with the desktop's persistent guest identity, public Classic Quick Match, and private multiplayer rooms. Google sign-in and account linking are available in the browser version. [Hosted game](https://planetfall.pages.dev/)

Use **Planetfall → Return to desktop menu** or `Ctrl+Shift+M` to switch modes. If a mode fails to open, the launcher offers **Retry**. The hosted server may need time to wake up after inactivity.

## Offline solo modes

| Family | Offline play |
| --- | --- |
| Planetfall | Classic and Chaos with bots |
| PlanetRoyale | Solo battle royale with bots |
| PlanetRun | Solo obstacle tournament with bots |
| PlanetGun | Solo configurations of Team Deathmatch, PlanetStrike, PlanetWatch, PlanetSiege, and PlanetZombies |

Public matchmaking, multiplayer rooms and invitations, the global leaderboard and player presence belong to online play. Offline matches use the existing bot rules and award local XP, Fallbucks, and Crowns. Purchased and equipped cosmetics, Planet Pass rewards, and Career statistics and achievements also stay on the local profile. Offline earnings cannot transfer to an online guest or account.

## Install and update

`Planetfall-0.3.0-Setup-x64.exe` installs for the current Windows user and can create desktop and Start menu shortcuts. `Planetfall-0.3.0-Portable-x64.exe` runs without installing. Both variants save to the same Windows user's app data. The packages are unsigned, so Windows SmartScreen may display an unrecognized-app warning. Compare the download with its matching SHA-256 checksum before running it.

```powershell
Get-FileHash -Algorithm SHA256 .\Planetfall-0.3.0-Setup-x64.exe
```

Run a newer setup file to update, or replace the portable executable. The installer preserves Planetfall app data during uninstall. Keep the Windows user profile to retain local saves and guest credentials.

## Local saves and recovery

The default Windows save path is `%APPDATA%\Planetfall\offline\player-profiles.json`. The JSON file contains the versioned local offline profiles and settlement receipts. Electron keeps the corresponding offline guest credential and preferences in a dedicated persistent partition of the same app data directory. To back up the offline profile and its identity together, close Planetfall and back up `%APPDATA%\Planetfall`.

The game validates saves and replaces them atomically. When the primary file is unreadable and `player-profiles.json.bak` is valid, the game keeps a `player-profiles.json.corrupt-*` copy of the damaged file and restores the backup. The recovered save may be one completed write behind. If neither file can be read, or the save has a newer unsupported format, the launcher stops offline startup and preserves the files. An interrupted shutdown may lose changes that were still pending.

## Runtime and isolation

Electron starts a Node worker from `resources/offline/`. The worker initializes the same authoritative game simulation as the hosted server, then binds to an OS-assigned port on `127.0.0.1`. Electron waits for readiness and serves the bundled client at `planetfall://offline/` from a separate session. The session permits its own local assets and one designated loopback WebSocket. Electron adds a freshly generated capability to that handshake outside the renderer. The local server verifies the peer address, Host, Origin and capability. Electron revokes the session and asks the worker to flush saves and shut down when the player leaves offline mode or quits.

The offline game renderer has sandboxing and context isolation, with Node integration disabled and no preload or filesystem bridge. The online game renderer keeps its own guest partition, navigation and network allowlist, and read-only desktop guest metadata. Hosted game traffic uses the canonical Pages and Render endpoints. Fullscreen and pointer lock require the trusted main game frame. The native **Open browser version** menu item opens the canonical site without transferring the guest credential.

## Build and validate

Build on Windows from a Git checkout with Node.js 22.x and npm 10 or newer. Install both lockfiles from the repository root.

```powershell
npm ci
npm run desktop:install
npm run desktop:test
npm run desktop:stage
npm run desktop:dev
```

`desktop:stage` prepares `dist-desktop/offline-stage` with a desktop-specific production client, compiled server and shared workspace, and lockfile-resolved server dependencies. The offline client bundle receives no Vite environment-file values or inherited `VITE_` variables. The installer places these runtime files outside ASAR, with the launcher and Electron main process inside `app.asar`. Electron supplies Node and Rapier includes its WebAssembly. The stage omits source maps and development dependencies. The hosted database and account provider are unnecessary for running offline.

```powershell
npm run desktop:dist
```

This stages a fresh runtime and produces the NSIS installer, portable executable and `SHA256SUMS-v<version>.txt` under `dist-desktop/v<version>/`. To build only `win-unpacked`, run `npm --prefix desktop run pack`. Publish is disabled. Package metadata records the source Git revision and whether the application source tree had local changes. A build with `planetfallSourceDirty: true` is a working-tree build.

```powershell
npm run desktop:smoke
node desktop/offline-smoke.cjs classic
node desktop/offline-smoke.cjs chaos
node desktop/offline-smoke.cjs families
```

The suites launch `dist-desktop/v<version>/win-unpacked/Planetfall.exe` with fresh temporary app data. Set `PLANETFALL_DESKTOP_EXE` to test an installed executable at a different path. `desktop:smoke` uses an intercepted hosted page to exercise the Electron sandbox, fullscreen, pointer lock, clipboard, recovery and guest preferences. `offline-smoke.cjs` uses real local gameplay, authoritative snapshots and match results while blocking external resolution and proxying outbound renderer traffic to an unreachable local port. The scripts print the evidence directory for each run.

The installed-build smoke uses an unreachable external proxy and blocks external name resolution. It exercises offline launch, gameplay, saved progress after restart, and return to the launcher. The online fixture checks the handoff to the hosted origin and the desktop guest controls. A manual hosted match and a disconnected Windows install are separate release checks.
