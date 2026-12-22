<div align="center">

<h1><img src="docs/media/planetfall-logo.png" width="900" alt="Planetfall"></h1>

<img src="client/site/media/hero-social.jpg" width="1000" alt="Planetfall astronauts and colorful worlds rendered from the game">

## Tiny planets. Big chaos.

Grapple between tiny worlds, race through orbital obstacle courses, and battle your friends across four ways to play.

Made by [Christopher Rivera](https://github.com/chrisriv10).

**[Play Now](https://planetfall.pages.dev/play/)** &nbsp; · &nbsp; **[Download for Windows](https://github.com/chrisriv10/Planetfall/releases/latest)**

[![GitHub stars](https://img.shields.io/github/stars/chrisriv10/Planetfall?style=flat&logo=github)](https://github.com/chrisriv10/Planetfall/stargazers)
[![Latest release](https://img.shields.io/github/v/release/chrisriv10/Planetfall?style=flat)](https://github.com/chrisriv10/Planetfall/releases/latest)
[![Total release downloads](https://img.shields.io/github/downloads/chrisriv10/Planetfall/total?style=flat)](https://github.com/chrisriv10/Planetfall/releases)
[![Build status](https://img.shields.io/github/actions/workflow/status/chrisriv10/Planetfall/ci.yml?branch=main&style=flat)](https://github.com/chrisriv10/Planetfall/actions/workflows/ci.yml)

</div>

## Four ways to play

### Planetfall · Classic and Chaos

<img src="client/site/media/classic.webp" width="780" alt="Planetfall astronauts and tiny planets in the original arena">

Collect Scrap, fire your cannon, and grapple over to raid your rivals. The last planet standing wins. Chaos adds a random rule to each match.

### PlanetRoyale · Solo, Duo, and Squad

<img src="client/site/media/royale.webp" width="780" alt="Orbital Isle viewed from above">

Drop from the Starliner onto Orbital Isle. Grab what you can, stay ahead of The Void, and outlast the other crews.

### PlanetRun · Obstacle tournaments

<img src="client/site/media/run.webp" width="780" alt="PlanetRun obstacle course suspended above a planet">

Jump, dive, and qualify through six orbital courses. Make it to the finale and take the crown.

### PlanetGun · Arena and team modes

<img src="client/site/media/gun.webp" width="780" alt="PlanetGun's Nova Block arena and surrounding orbital structures">

Play Team Deathmatch, plant or defuse in PlanetStrike, contest the relay in PlanetWatch, breach or defend in PlanetSiege, or survive together in PlanetZombies.

## Make it your own

Wear a new suit, leave a trail, or celebrate with an emote. Earn Fallbucks, unlock cosmetics through the 50-level Planet Pass, and track your matches and achievements in Career.

<img src="client/site/media/cosmetics.webp" width="780" alt="Four astronaut suits from Planetfall's cosmetics collection">

## Get into a match

- **Browser.** Pick a family and name, then play solo with bots or share a private room invite. **Quick Match** serves public Classic lobbies. [Play Planetfall](https://planetfall.pages.dev/play/)
- **Windows.** [Download v0.3.0](https://planetfall.pages.dev/download/) for online guest play or offline bot matches. The x64 installer and portable app are unsigned. [Release notes and checksums](https://github.com/chrisriv10/Planetfall/releases/tag/v0.3.0)
- **Offline.** Play all four game families locally. Progress stays on this PC, separate from your desktop online guest and browser accounts. [Desktop guide](desktop/README.md)

Play with a keyboard and mouse or a supported gamepad. Browser players can use optional Google sign-in where enabled. Career is private and public leaderboard listings are opt-in. [Profiles and accounts](docs/PLAYER_PROFILES.md)

## Build it locally

Use Node.js 22 and npm 10 or newer.

```sh
npm ci
npm run dev
```

Open the Vite address for the website, or go to `/play/` for the game. The TypeScript workspaces contain the Vite/Three.js client, authoritative Express/Socket.IO server, and shared rules and contracts. Electron packages the Windows app and its offline runtime.

```sh
npm run typecheck
npm run build
npm test
npx playwright install chromium
npm run test:e2e
```

[Development guide](docs/DEVELOPMENT.md) · [Deployment](docs/DEPLOYMENT.md) · [Desktop packaging](desktop/README.md) · [Report a bug](https://github.com/chrisriv10/Planetfall/issues)

## Credits

Menu music **“Low Battery”** and match music **“Bot City”** are by **David KBD** from *My Little Bots*, used under CC BY 4.0. [Music pack](https://davidkbd.itch.io/my-little-bots-crazy-music-for-robots-asset-pack) · [License for the music](https://creativecommons.org/licenses/by/4.0/) · [Third-party notices](THIRD_PARTY_NOTICES.md)
