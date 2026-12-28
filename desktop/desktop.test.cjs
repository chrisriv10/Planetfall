'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { EventEmitter } = require('node:events');
const { approvedNavigation, approvedNetwork, windowOptions, PRODUCTION_URL } = require('./policy.cjs');
test('production navigation accepts only canonical HTTPS and excludes accounts', () => {
  assert.ok(approvedNavigation(PRODUCTION_URL));
  for (const url of ['https://planetfall.pages.dev.evil.test/', 'https://evil.test/', 'http://planetfall.pages.dev/',
    'file:///C:/Windows/system.ini', 'javascript:alert(1)', 'https://user@planetfall.pages.dev/',
    'https://planetfall.pages.dev:444/', 'https://planetfall.pages.dev/api/account/start',
    'https://planetfall.pages.dev/api/%61ccount/complete', 'https://accounts.google.com/']) assert.equal(approvedNavigation(url), false, url);
});
test('live server HTTPS and WSS work; insecure and account requests fail closed', () => {
  assert.ok(approvedNetwork('wss://planetfall-server.onrender.com/socket.io/?transport=websocket'));
  assert.ok(approvedNetwork('https://planetfall-server.onrender.com/socket.io/'));
  assert.equal(approvedNavigation('https://planetfall-server.onrender.com/'), false);
  for (const url of ['ws://planetfall-server.onrender.com/', 'https://planetfall-server.onrender.com/api/account/session', 'https://localhost:3000/', 'https://accounts.google.com/']) assert.equal(approvedNetwork(url), false);
});
test('malformed, nested-encoded and ambiguous API paths fail closed', () => {
  for (const origin of ['https://planetfall.pages.dev', 'https://planetfall-server.onrender.com']) {
    for (const pathname of ['/api', '/API/account', '/%61pi/account', '/%2561pi%252faccount/start', '/%252561pi/account',
      '/foo/%2e%2e/api/account', '//api/account', '/%5capi/account', '/%2fapi/account', '/api%2Faccount', '/assets/%zz', '/assets/%', '/assets/%E0%A4']) {
      assert.equal(approvedNetwork(origin + pathname), false, origin + pathname);
    }
  }
  assert.ok(approvedNetwork(PRODUCTION_URL + 'assets/game.js'));
});
const { OFFLINE_URL, OFFLINE_PARTITION } = require('./offline-session.cjs');
const tick = () => new Promise(resolve => setImmediate(resolve));

function fixture({ connection = () => true, ready = Promise.resolve({ port: 49321 }), stop = async () => true } = {}) {
  const windows = [];
  const sessions = new Map();
  const events = [];
  const shellCalls = [];
  let userActive = true;
  let failRuntime;
  let rejectLoad;
  let menu;
  class Window extends EventEmitter {
    constructor(options) {
      super();
      this.options = options;
      this.visible = false;
      const contents = Object.assign(new EventEmitter(), {
        id: windows.length + 1,
        mainFrame: { url: '' },
        getURL: () => this.url,
        send: (channel, status) => {
          assert.equal(channel, 'planetfall:launcher-state');
          events.push(status);
        },
        setWindowOpenHandler: callback => assert.equal(callback().action, 'deny'),
        executeJavaScriptInIsolatedWorld: async (world, scripts, gesture) => {
          assert.equal(world, 999);
          assert.equal(gesture, false);
          return scripts[0].code === 'navigator.userActivation.isActive' ? userActive : connection(scripts[0].code);
        },
      });
      this.webContents = contents;
      windows.push(this);
    }
    isDestroyed() { return this.destroyed; }
    isFocused() { return this.visible; }
    isVisible() { return this.visible; }
    isMinimized() { return false; }
    show() { this.visible = true; }
    hide() { this.visible = false; }
    focus() {}
    destroy() {
      this.destroyed = true;
      this.visible = false;
      this.emit('closed');
    }
    async loadURL(url) {
      this.url = this.webContents.mainFrame.url = url;
      if (rejectLoad === url) throw new Error('Unable to load');
      this.webContents.emit('did-finish-load');
      this.emit('ready-to-show');
    }
  }
  const app = new EventEmitter();
  Object.assign(app, { setName() {}, enableSandbox() {}, setAppUserModelId() {}, requestSingleInstanceLock: () => true,
    whenReady: () => Promise.resolve(), quit() {
      const event = { preventDefault() { this.cancelled = true; } };
      app.emit('before-quit', event);
      if (!event.cancelled) for (const window of windows.filter(window => !window.isDestroyed())) window.destroy();
    } });
  const ipcMain = new EventEmitter();
  const electron = {
    app, ipcMain, BrowserWindow: Window, session: { fromPartition(partition) {
      if (!sessions.has(partition)) {
        const entry = new EventEmitter();
        entry.setPermissionRequestHandler = callback => { entry.permission = callback; };
        entry.setPermissionCheckHandler = callback => { entry.check = callback; };
        entry.webRequest = { onBeforeRequest: callback => { entry.request = callback; } };
        sessions.set(partition, entry);
      }
      return sessions.get(partition);
    } },
    protocol: { registerSchemesAsPrivileged: schemes => assert.equal(schemes[0].scheme, 'planetfall') },
    Menu: { buildFromTemplate: value => value, setApplicationMenu: value => { menu = value; } },
    shell: { openExternal: async url => shellCalls.push(url) },
  };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, 'main.cjs'), 'utf8'), { __dirname, process, console,
    require(name) {
      if (name === 'electron') return electron;
      if (name === './offline-runtime.cjs') return {
        offlineRuntimePaths: () => ({ clientDirectory: 'bundled client' }),
        startOfflineRuntime(_paths, failure) {
          failRuntime = failure;
          return { ready, stop: async () => { events.push('stop'); return stop(); } };
        },
      };
      if (name === './offline-session.cjs') return {
        ...require(name),
        async attachOfflineSession(_session, contents, options) {
          assert.equal(contents, windows.at(-1).webContents);
          assert.equal(options.clientDirectory, 'bundled client');
          return () => events.push('revoke');
        },
      };
      return require(name);
    },
  });
  return {
    app, windows, sessions, events, shellCalls,
    action(name, { sender = windows[0].webContents, senderFrame = sender.mainFrame } = {}) {
      ipcMain.emit('planetfall:launcher-action', { sender, senderFrame }, name);
    },
    get menuItems() { return menu[0].submenu; },
    get viewItems() { return menu[1].submenu; },
    set userActive(value) { userActive = value; },
    failLoading(url) { rejectLoad = url; },
    crashRuntime() { failRuntime(); },
  };
}

const request = (handler, details) => new Promise(resolve => handler(details, resolve));
const preventable = () => ({ preventDefault() { this.blocked = true; } });

test('startup renders the isolated local launcher and accepts actions only from its main frame', async () => {
  const { windows, sessions, events, action } = fixture();
  await tick();
  const [launcher] = windows;
  assert.ok(launcher.url.endsWith('/launcher.html'));
  assert.equal(launcher.isVisible(), true);
  assert.equal(launcher.options.webPreferences.partition, 'planetfall-launcher');
  assert.equal(launcher.options.webPreferences.nodeIntegration, false);
  assert.equal(launcher.options.webPreferences.sandbox, true);
  assert.equal(launcher.options.webPreferences.contextIsolation, true);
  const local = sessions.get('planetfall-launcher');
  const document = { method: 'GET', url: launcher.url, resourceType: 'mainFrame', webContentsId: launcher.webContents.id };
  assert.equal((await request(local.request, document)).cancel, false);
  assert.equal((await request(local.request, { ...document, webContentsId: 8 })).cancel, true);
  assert.equal((await request(local.request, { ...document, method: 'POST' })).cancel, true);
  assert.equal((await request(local.request, { ...document, url: PRODUCTION_URL })).cancel, true);
  assert.equal((await request(local.request, { ...document, url: launcher.url.replace('launcher.html', 'main.cjs') })).cancel, true);
  const stylesheet = { ...document, url: launcher.url.replace('launcher.html', 'launcher.css'), resourceType: 'stylesheet' };
  assert.equal((await request(local.request, stylesheet)).cancel, false);
  const astronaut = { ...document, url: launcher.url.replace('launcher.html', 'assets/launcher-astronaut.png'), resourceType: 'image' };
  assert.equal((await request(local.request, astronaut)).cancel, false);
  assert.equal((await request(local.request, { ...astronaut, webContentsId: 8 })).cancel, true);
  assert.equal((await request(local.request, { ...astronaut, resourceType: 'mainFrame' })).cancel, true);
  assert.equal((await request(local.request, { ...astronaut, url: astronaut.url.replace('launcher-astronaut.png', 'other.png') })).cancel, true);
  const blocked = preventable();
  launcher.webContents.emit('will-frame-navigate', blocked);
  assert.equal(blocked.blocked, true);
  action('online', { senderFrame: { url: launcher.url } });
  action('offline', { sender: { mainFrame: launcher.webContents.mainFrame } });
  action({ type: 'online' });
  assert.equal(windows.length, 1);
  assert.equal(events.at(-1).state, 'menu');
});

test('online renderer keeps guest security and returns or retries through the launcher', async () => {
  const run = fixture();
  const { windows, sessions, events, action } = run;
  await tick();
  action('online');
  await tick();
  const [launcher, online] = windows;
  assert.equal(online.url, PRODUCTION_URL);
  assert.equal(online.options.webPreferences.partition, 'persist:planetfall-guest');
  assert.match(online.options.webPreferences.preload, /[/\\]preload\.cjs$/);
  assert.equal(launcher.isVisible(), false);
  assert.equal(online.isVisible(), true);
  const guest = sessions.get(windowOptions.webPreferences.partition);
  const trusted = { isMainFrame: true, requestingUrl: PRODUCTION_URL };
  const grant = (permission, details = trusted) => new Promise(resolve => guest.permission(online.webContents, permission, resolve, details));
  assert.equal(await grant('pointerLock'), true);
  assert.equal(await grant('pointerLock', { ...trusted, isMainFrame: false }), false);
  assert.equal(await grant('fullscreen', { ...trusted, requestingUrl: 'https://evil.test/' }), false);
  assert.equal(guest.check(online.webContents, 'pointerLock', PRODUCTION_URL, trusted), true);
  assert.equal(guest.check(online.webContents, 'clipboard-sanitized-write', PRODUCTION_URL, trusted), false);
  assert.equal(await grant('clipboard-sanitized-write'), true);
  run.userActive = false;
  assert.equal(await grant('clipboard-sanitized-write'), false);
  assert.equal(await grant('clipboard-read'), false);
  assert.equal(await grant('media'), false);
  assert.equal((await request(guest.request, { url: launcher.url })).cancel, true);
  const blocked = Object.assign(preventable(), { url: 'https://accounts.google.com/' });
  online.webContents.emit('will-frame-navigate', blocked);
  assert.equal(blocked.blocked, true);
  const download = preventable();
  guest.emit('will-download', download);
  assert.equal(download.blocked, true);
  online.webContents.emit('did-fail-load', {}, -105, 'DNS unavailable', PRODUCTION_URL, true);
  await tick();
  assert.equal(online.isDestroyed(), true);
  assert.equal(launcher.isVisible(), true);
  assert.equal(events.at(-1).state, 'online-error');
  assert.equal(events.at(-1).retry, true);
  action('retry');
  await tick();
  assert.equal(windows.at(-1).url, PRODUCTION_URL);
  assert.equal(run.viewItems[0].accelerator, 'F11');
  run.menuItems[0].click();
  await tick();
  assert.equal(windows.at(-1).isDestroyed(), true);
  assert.equal(events.at(-1).state, 'menu');
  run.menuItems[2].click();
  assert.deepEqual(run.shellCalls, [PRODUCTION_URL]);
});

test('offline readiness gates display and return revokes access before stopping the worker', async () => {
  const startup = Promise.withResolvers();
  const stopped = Promise.withResolvers();
  const run = fixture({ ready: startup.promise, stop: () => stopped.promise });
  const { windows, events, action } = run;
  await tick();
  action('offline');
  assert.equal(events.at(-1).state, 'offline-starting');
  assert.equal(windows.length, 1);
  startup.resolve({ port: 49321 });
  await tick();
  const [launcher, game] = windows;
  assert.equal(game.url, OFFLINE_URL);
  assert.equal(game.options.webPreferences.partition, OFFLINE_PARTITION);
  assert.equal(game.options.webPreferences.preload, undefined);
  assert.equal(launcher.isVisible(), false);
  assert.equal(game.isVisible(), true);
  assert.ok(events.some(event => event.state === 'offline-loading'));
  assert.ok(events.some(event => event.state === 'offline-opening'));
  run.menuItems[0].click();
  await tick();
  assert.equal(launcher.isVisible(), true);
  assert.equal(game.isDestroyed(), true);
  assert.deepEqual(events.slice(-2), ['revoke', 'stop']);
  action('online');
  assert.equal(windows.length, 2);
  stopped.resolve(true);
  await tick();
  assert.equal(events.at(-1).state, 'menu');
  action('online');
  await tick();
  assert.equal(windows.at(-1).url, PRODUCTION_URL);
});

test('offline crash recovers in the launcher and app quit waits for a retry to flush', async () => {
  const stopped = Promise.withResolvers();
  let calls = 0;
  const run = fixture({ stop: () => ++calls === 1 ? true : stopped.promise });
  const { app, windows, events, action } = run;
  await tick();
  action('offline');
  await tick();
  run.crashRuntime();
  await tick();
  assert.equal(events.at(-1).state, 'offline-error');
  assert.equal(events.at(-1).retry, true);
  assert.equal(windows[0].isVisible(), true);
  action('retry');
  await tick();
  assert.equal(windows.at(-1).url, OFFLINE_URL);
  app.quit();
  await tick();
  assert.equal(windows[0].destroyed, undefined);
  stopped.resolve(true);
  await tick();
  assert.ok(windows.every(window => window.isDestroyed()));
});

test('a missing offline asset returns to retry without opening the online game', async () => {
  const run = fixture();
  await tick();
  run.failLoading(OFFLINE_URL);
  run.action('offline');
  await tick();
  assert.equal(run.events.at(-1).state, 'offline-error');
  assert.equal(run.events.at(-1).retry, true);
  assert.ok(run.windows.every(window => window.url !== PRODUCTION_URL));
  run.action('menu');
  await tick();
  assert.equal(run.events.at(-1).state, 'menu');
});

test('launcher presents button choices, status, and the packaged astronaut', () => {
  const page = fs.readFileSync(path.join(__dirname, 'launcher.html'), 'utf8');
  assert.ok(page.includes('data-desktop-action="online"'));
  assert.ok(page.includes('data-desktop-action="offline"'));
  assert.ok(page.includes('aria-live="polite"'));
  assert.ok(page.includes('src="assets/launcher-astronaut.png"'));
  assert.ok(page.includes("default-src 'none'"));
  assert.ok(!page.includes('<script'));
});

test('packaging includes the shell with a separate offline runtime and keeps x64 NSIS/portable', () => {
  const config = require('./electron-builder.cjs');
  assert.equal(config.publish, null);
  assert.equal(config.asar, true);
  assert.deepEqual(config.win.target.map(target => target.target), ['nsis', 'portable']);
  assert.ok(config.win.target.every(target => target.arch.join() === 'x64'));
  for (const file of ['assets/planetfall.ico', 'assets/launcher-astronaut.png', 'launcher.html', 'launcher.css', 'launcher-preload.cjs', 'offline-runtime.cjs']) {
    assert.ok(config.files.includes(file), file);
  }
  assert.ok(!config.files.some(file => /server|client|shared|offline-worker/.test(file)));
  assert.deepEqual(config.extraResources, [
    { from: '../dist-desktop/offline-stage', to: 'offline', filter: ['**/*', '!node_modules{,/**}'] },
    { from: '../dist-desktop/offline-stage/node_modules', to: 'offline/node_modules', filter: ['**/*'] },
  ]);
  assert.equal(require('./package.json').main, 'main.cjs');
});

test('offline launch separates cold renderer startup from one bounded connection attempt', async () => {
  for (const outcome of ['ready', 'initialization timeout', 'connection timeout']) {
    const body = { dataset: { offlineGame: 'true' } };
    const timers = new Map();
    let check, online = false, observing = false;
    const run = fixture({ connection(code) {
      return vm.runInNewContext(code, {
        document: { body, querySelector: selector => online && selector === '#connection-pill.online' ? {} : null },
        MutationObserver: class {
          constructor(fn) { check = fn; }
          observe() { observing = true; }
          disconnect() { observing = false; }
        },
        setTimeout(fn, ms) { timers.set(fn, ms); return fn; },
        clearTimeout(fn) { timers.delete(fn); },
      });
    } });
    await tick();
    run.action('offline');
    await tick();
    assert.deepEqual([...timers.values()], [30000]);
    if (outcome !== 'initialization timeout') {
      body.dataset.offlineConnecting = 'true';
      check();
      const connectionTimer = [...timers.keys()][0];
      check();
      assert.deepEqual([...timers.values()], [12000]);
      assert.equal([...timers.keys()][0], connectionTimer);
    }
    if (outcome === 'ready') { online = true; check(); }
    else [...timers.keys()][0]();
    await tick();
    assert.equal(timers.size, 0);
    assert.equal(observing, false);
    if (outcome === 'ready') assert.equal(run.windows[1].visible, true);
    else assert.equal(run.windows[1].destroyed, true);
  }
});
