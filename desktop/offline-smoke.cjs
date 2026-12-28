'use strict';
// Runs the bundled game through the actual Electron app using isolated user data.
const { _electron, expect } = require('@playwright/test');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const executablePath = process.env.PLANETFALL_DESKTOP_EXE || path.resolve(__dirname, '../dist-desktop', 'v'+require('./package.json').version, 'win-unpacked', 'Planetfall.exe');
const journey = process.argv[2] || 'classic';
const output = fs.mkdtempSync(path.join(os.tmpdir(), `planetfall-desktop-${journey}-`));
// The release runner passes only its own isolated profile for the upgrade check.
const upgrade = journey === 'upgrade';
const profile = upgrade ? process.env.PLANETFALL_UPGRADE_PROFILE : path.join(output, 'user-data');
if (upgrade) {
  assertRunnerProfile();
  function assertRunnerProfile() {
    const fromTemp = path.relative(process.env.RUNNER_TEMP || os.tmpdir(), profile || '');
    if (process.env.RUNNER_ENVIRONMENT !== 'github-hosted' || !fromTemp || fromTemp.startsWith('..') ||
        path.isAbsolute(fromTemp) || !fs.existsSync(path.join(profile, 'offline', 'player-profiles.json'))) {
      throw new Error('Upgrade verification needs the isolated runner save.');
    }
  }
}
const env = { ...process.env };
delete env.ELECTRON_RUN_AS_NODE;
const external = new Set();
const errors = [];
const checks = [];
console.log(`Evidence: ${output}`);

function record(check, details = {}) {
  checks.push({ check, ...details });
  fs.writeFileSync(path.join(output, 'result.json'), JSON.stringify({ journey, checks, external: [...external], errors }, null, 2));
  console.log(check);
}

function observe(page) {
  const events = new Map();
  const trackExternal = value => {
    const url = new URL(value);
    if (['http:', 'https:', 'ws:', 'wss:'].includes(url.protocol) && url.hostname !== '127.0.0.1') external.add(url.origin);
  };
  page.on('request', request => trackExternal(request.url()));
  page.on('pageerror', error => errors.push(error.message));
  page.on('websocket', ws => {
    trackExternal(ws.url());
    ws.on('framereceived', frame => {
      const packet = String(frame.payload);
      if (!packet.startsWith('42')) return;
      try {
        const [event, value] = JSON.parse(packet.slice(2));
        events.set(event, value);
      } catch {}
    });
  });
  return events;
}

async function launch() {
  const app = await _electron.launch({ executablePath, env, timeout: 40_000, args: [
    ...(process.env.PLANETFALL_DESKTOP_DEV ? [__dirname] : []),
    `--user-data-dir=${profile}`, '--proxy-server=http://127.0.0.1:9',
    '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1',
  ] });
  const events = new WeakMap();
  app.on('window', page => events.set(page, observe(page)));
  const launcher = await app.firstWindow();
  try {
    await expect.poll(() => launcher.locator('img.astronaut').evaluate(image => image.naturalWidth)).toBe(700);
    await launcher.screenshot({ path: path.join(output, `launcher-${checks.length}.png`) });
    const pagePromise = app.waitForEvent('window', { timeout: 45_000 });
    await launcher.getByRole('button', { name: 'Play Offline' }).click();
    const page = await pagePromise;
    await expect(page.locator('#play-solo')).toBeEnabled({ timeout: 45_000 });
    expect(page.url()).toBe('planetfall://offline/');
    expect(await page.evaluate(() => [typeof require, typeof process, typeof window.planetfallDesktop])).toEqual(['undefined', 'undefined', 'undefined']);
    for (const selector of ['#quick-match', '#create-room', '#join-room', '#leaderboard-home', '#home-presence', '#account-home']) {
      await expect(page.locator(selector)).toBeHidden();
    }
    await page.locator('#settings-open').click();
    await page.locator('#graphics-quality').selectOption('low');
    await page.locator('#settings-close').click();
    await page.screenshot({ path: path.join(output, `home-${checks.length}.png`) });
    return { app, page, events: events.get(page), launcher };
  } catch (error) {
    try { await launcher.screenshot({ path: path.join(output, 'launcher-failure.png') }); } catch {}
    await app.close();
    throw error;
  }
}

async function goToFamily(page, family) {
  const button = page.locator(family);
  await button.click({ timeout: 15_000 });
  if (family !== '#family-planetfall') await page.locator('#mode-warning[role=status]').waitFor({ timeout: 15_000 });
  await expect(button).toHaveClass(/\bselected\b/);
  await page.locator('#play-solo').click({ timeout: 15_000 });
}

async function classic(current, chaos = false) {
  const { page, events } = current;
  const name = chaos ? 'Offline Chaos' : 'Offline Classic';
  await page.getByRole('textbox', { name: 'Name', exact: true }).fill(name);
  await goToFamily(page, '#family-planetfall');
  await expect(page.locator('#lobby-screen')).toBeVisible();
  await expect(page.locator('#player-list')).toContainText('BOT');
  await page.screenshot({ path: path.join(output, 'classic-lobby.png') });
  if (chaos) await page.locator('#mode-chaos').click();
  await expect(page.locator('#start-button')).toBeEnabled();
  await page.locator('#start-button').click();
  await expect.poll(() => events.get('match:snapshot')?.phase, { timeout: 40_000 }).toBe('playing');
  const player = () => events.get('match:snapshot').players.find(p => p.name === name);
  await expect(page.locator('#hud')).toBeVisible();
  await page.bringToFront();
  const canvas = page.locator('#game-canvas');
  await canvas.click({ position: { x: 650, y: 350 } });
  await expect.poll(() => page.evaluate(() => document.pointerLockElement?.id)).toBe('game-canvas');
  const before = player();
  // Strafe so the input is tangential even when the camera looks along
  // the spawn planet's gravity axis.
  await page.keyboard.down('KeyD');
  try {
    await expect.poll(() => {
      const after = player();
      return after.lastInputSequence > before.lastInputSequence && Math.hypot(after.position.x - before.position.x, after.position.y - before.position.y, after.position.z - before.position.z) > 0.1;
    }).toBe(true);
  } catch (error) {
    const after = player();
    console.error('Authoritative movement probe', { beforeSequence: before.lastInputSequence, afterSequence: after.lastInputSequence,
      beforePosition: before.position, afterPosition: after.position, alive: after.alive });
    throw error;
  } finally { await page.keyboard.up('KeyD'); }
  expect(events.get('match:snapshot').players.some(p => p.isBot)).toBe(true);
  await page.screenshot({ path: path.join(output, 'gameplay.png') });
  record(`${name} moved in an authoritative match with bots`);
  await expect(page.locator('#results-screen')).toBeVisible({ timeout: 490_000 });
  await expect(page.locator('#results-screen')).toContainText('Progress saved.', { timeout: 20_000 });
  const saved = events.get('profile:state');
  expect(saved.sessionTotalXp).toBeGreaterThan(0);
  expect(saved.career.families.planetfall.completions).toBe(1);
  await page.screenshot({ path: path.join(output, 'results.png') });
  await page.locator('#rematch-button').click();
  await expect(page.locator('#lobby-screen')).toBeVisible({ timeout: 25_000 });
  await page.locator('#leave-lobby').click();
  await expect(page.locator('#home-screen')).toBeVisible();
  record(`${name} finished, saved progression, and returned through the rematch lobby`, { xp: saved.sessionTotalXp, fallbucks: saved.fallbucks });
  return saved;
}

async function families(current) {
  const { page, events } = current;
  await goToFamily(page, '#family-br');
  await page.screenshot({ path: path.join(output, 'planetroyale-solo.png') });
  await page.locator('#br-quick-players').selectOption('10');
  await page.locator('#br-quick-start').click();
  await expect.poll(() => events.get('br:match:snapshot')?.players.some(p => p.isBot), { timeout: 45_000 }).toBe(true);
  await expect(page.locator('#br-hud')).toBeVisible();
  const pick = (event) => events.get(event)?.players.find(p => !p.isBot);
  await expect.poll(() => pick('br:match:snapshot')?.deployment, { timeout: 45_000 }).toBe('attached');
  await expect.poll(() => events.get('br:match:snapshot')?.phase, { timeout: 45_000 }).toBe('ship');
  await page.bringToFront();
  await page.keyboard.press('Space');
  await expect.poll(() => pick('br:match:snapshot')?.deployment).toBe('freefall');
  record('PlanetRoyale launched its ten-pilot Solo match with bots and accepted a Starliner drop');
  await leaveGame(page);

  await goToFamily(page, '#family-pr');
  await expect(page.locator('#pr-lobby-screen')).toBeVisible();
  await page.screenshot({ path: path.join(output, 'planetrun-lobby.png') });
  await openConfig(page);
  await page.locator('#pr-target').selectOption('10');
  await page.locator('#pr-ready').click();
  await page.locator('#pr-start').click();
  await expect.poll(() => events.get('pr:match:snapshot')?.players.some(p => p.isBot), { timeout: 35_000 }).toBe(true);
  record('PlanetRun loaded an obstacle tournament with bots');
  await leaveGame(page);

  for (const mode of ['deathmatch', 'planetstrike', 'planetwatch', 'planetsiege', 'planetzombies']) {
    await goToFamily(page, '#family-pg');
    await expect(page.locator('#pg-lobby-screen')).toBeVisible();
    await page.locator('.pg-mode-heading select').selectOption(mode);
    await expect.poll(() => events.get('pg:room:state')?.configuration.mode || 'deathmatch').toBe(mode);
    await page.screenshot({ path: path.join(output, `planetgun-${mode}-lobby.png`) });
    await openConfig(page);
    await page.locator('#pg-target').selectOption('4');
    await page.locator('#pg-ready').click();
    await page.locator('#pg-start').click();
    await expect(page.locator('#pg-hud')).toBeVisible({ timeout: 45_000 });
    await expect.poll(() => {
      const snapshot = events.get('pg:match:snapshot');
      return snapshot?.phase === 'playing' && (snapshot.mode?.id || 'deathmatch') === mode && snapshot.players.some(p => p.isBot);
    }, { timeout: 45_000 }).toBe(true);
    if (mode === 'deathmatch') {
      await page.bringToFront();
      await page.locator('#game-canvas').click({ position: { x: 650, y: 350 } });
      await expect.poll(() => page.evaluate(() => document.pointerLockElement?.id)).toBe('game-canvas');
      const gun = () => pick('pg:match:snapshot')?.guns[0];
      const initial = gun().magazine;
      await page.mouse.down();
      try { await expect.poll(() => gun().magazine).toBeLessThan(initial); }
      finally { await page.mouse.up(); }
      record('PlanetGun authorized local firing and ammunition use');
    }
    record(`PlanetGun ${mode} reached active play with bots`);
    await leaveGame(page);
  }
}

async function openConfig(page) {
  const config = page.locator('.screen.active .lobby-configuration');
  if (!await config.evaluate(element => element.open)) await config.locator(':scope > summary').click();
}

async function leaveGame(page) {
  if (!await page.locator('#pause-overlay').isVisible()) await page.keyboard.press('Escape');
  await expect(page.locator('#pause-overlay')).toBeVisible();
  await page.locator('#pause-leave').click();
  await expect(page.locator('#home-screen')).toBeVisible();
}

async function returnToLauncher(current) {
  const { app, page, launcher } = current;
  const { serverUrl } = await page.evaluate(async () => await (await fetch('/runtime.json')).json());
  await app.evaluate(({ Menu }) => {
    const item = Menu.getApplicationMenu().getMenuItemById('desktop-return');
    item.click();
  });
  await expect(launcher.getByRole('heading', { name: 'Ready to play' })).toBeVisible();
  await expect.poll(() => page.isClosed()).toBe(true);
  await expect(fetch(`${serverUrl}/health`, { signal: AbortSignal.timeout(2000) })).rejects.toThrow();
  record('Desktop menu closed the old game window and released its local port');
}

async function run() {
  let current = await launch();
  try {
    record('Fresh profile launched the offline game with the external resolver and proxy blocked');
    if (upgrade) {
      const old = JSON.parse(fs.readFileSync(process.env.PLANETFALL_UPGRADE_RESULT, 'utf8'));
      const expected = old.checks.find(c => c.xp > 0);
      expect(expected).toBeDefined();
      await expect.poll(() => current.events.get('profile:ready')?.profile?.sessionTotalXp).toBe(expected.xp);
      const actual = current.events.get('profile:ready').profile;
      expect(actual.fallbucks).toBe(expected.fallbucks);
      expect(actual.career.families.planetfall.completions).toBe(1);
      record('The upgraded app loaded the original earned XP, balance and completion');
    } else if (journey === 'families') {
      await families(current);
    } else {
      const progress = await classic(current, journey === 'chaos');
      await current.app.close();
      current = await launch();
      const { page, events } = current;
      await expect.poll(() => events.get('profile:ready')?.profile?.sessionTotalXp).toBe(progress.sessionTotalXp);
      await page.locator('#career-home').click();
      const career = page.getByRole('dialog', { name: 'Offline Career' });
      await expect(career).toBeVisible();
      await expect(career.locator('.experience-achievement.is-unlocked').filter({ hasText: 'First Landing' })).toBeVisible();
      await page.keyboard.press('Escape');
      await page.locator('#pass-home').click();
      await expect(page.locator('#pass-overlay')).toBeVisible();
      await page.keyboard.press('Escape');
      await page.locator('#shop-home').click();
      await expect(page.locator('#shop-balance')).toHaveText(String(progress.fallbucks));
      record('Restart restored earned progression, Offline Career, Shop and Planet Pass');
    }
    await returnToLauncher(current);
    expect([...external]).toEqual([]);
    expect(errors).toEqual([]);
    record('Offline browser emitted zero external requests and had no JavaScript errors');
  } catch (error) {
    try { await current.page.screenshot({ path: path.join(output, 'game-failure.png'), timeout: 3000 }); } catch {}
    throw error;
  } finally { await current.app.close(); }
}

run().catch(error => {
  record('FAILED', { error: error.message });
  console.error(error);
  process.exitCode = 1;
});
