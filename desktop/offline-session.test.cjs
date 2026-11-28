'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { randomBytes } = require('node:crypto');
const { OFFLINE_PARTITION, OFFLINE_ORIGIN, OFFLINE_URL, registerOfflineScheme, attachOfflineSession } = require('./offline-session.cjs');
const { approvedNetwork, windowOptions } = require('./policy.cjs');

const port = 49233;
const socketUrl = 'ws://127.0.0.1:' + port + '/socket.io/?EIO=4&transport=websocket';

async function fixture(t) {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'planetfall-session-'));
  t.after(() => fs.rm(directory, { recursive: true, force: true }));
  const clientDirectory = path.join(directory, 'client');
  await fs.mkdir(path.join(clientDirectory, 'assets'), { recursive: true });
  await fs.writeFile(path.join(clientDirectory, 'index.html'), '<title>Offline</title>');
  await fs.writeFile(path.join(clientDirectory, 'assets', 'main.js'), 'export const offline = true;');
  await fs.writeFile(path.join(clientDirectory, 'assets', 'main.js.map'), '{}');
  const privateDirectory = path.join(directory, 'private');
  await fs.mkdir(privateDirectory);
  await fs.writeFile(path.join(privateDirectory, 'private.js'), 'private');
  await fs.symlink(privateDirectory, path.join(clientDirectory, 'assets', 'other'), 'junction');
  const hooks = {};
  const offline = Object.assign(new EventEmitter(), {
    protocol: {
      handle(name, callback) { assert.equal(name, 'planetfall'); hooks.handle = callback; },
      unhandle(name) { assert.equal(name, 'planetfall'); delete hooks.handle; },
    },
    webRequest: {
      onBeforeRequest(callback) { hooks.network = callback; },
      onBeforeSendHeaders(callback) { hooks.headers = callback; },
    },
    setPermissionRequestHandler(callback) { hooks.permission = callback; },
    setPermissionCheckHandler(callback) { hooks.check = callback; },
    async setProxy(config) { assert.deepEqual(config, { mode: 'direct' }); },
  });
  const contents = Object.assign(new EventEmitter(), { id: 42, session: offline, mainFrame: { url: OFFLINE_URL },
    getURL: () => OFFLINE_URL, isDestroyed: () => false, setWindowOpenHandler(callback) { hooks.open = callback; } });
  const sessions = { fromPartition(partition) { assert.equal(partition, OFFLINE_PARTITION); return offline; } };
  const options = { clientDirectory, port, capability: randomBytes(32).toString('hex') };
  const revoke = await attachOfflineSession(sessions, contents, options);
  t.after(revoke);
  const socket = { webContentsId: contents.id, frame: contents.mainFrame, initiatorOrigin: OFFLINE_ORIGIN,
    url: socketUrl, resourceType: 'webSocket', method: 'GET' };
  return { hooks, contents, offline, revoke, sessions, options, socket };
}

test('offline scheme supports a stable secure origin and leaves online policy and partition separate', () => {
  registerOfflineScheme({ registerSchemesAsPrivileged(schemes) {
    assert.deepEqual(schemes, [{ scheme: 'planetfall', privileges: {
      standard: true, secure: true, supportFetchAPI: true, corsEnabled: true,
    } }]);
  } });
  assert.notEqual(OFFLINE_PARTITION, windowOptions.webPreferences.partition);
  assert.equal(approvedNetwork(OFFLINE_URL), false);
  assert.equal(approvedNetwork(socketUrl), false);
});

test('offline protocol serves installed client files and a public endpoint under a restrictive CSP', async t => {
  const { hooks } = await fixture(t);
  const get = (url, method = 'GET') => hooks.handle({ url, method });
  const document = await get(OFFLINE_URL);
  assert.equal(await document.text(), '<title>Offline</title>');
  assert.equal(document.headers.get('x-content-type-options'), 'nosniff');
  const csp = document.headers.get('content-security-policy');
  assert.ok(csp.includes("script-src 'self' 'wasm-unsafe-eval'"));
  assert.ok(csp.includes("connect-src 'self' ws://127.0.0.1:" + port + "/socket.io/"));
  assert.equal((await get(OFFLINE_URL + 'assets/main.js')).headers.get('content-type'), 'text/javascript');
  const config = await get(OFFLINE_URL + 'runtime.json');
  assert.deepEqual(await config.json(), { serverUrl: 'http://127.0.0.1:' + port });
  assert.equal(config.headers.get('cache-control'), 'no-store');
  for (const file of ['assets/main.js.map', 'assets/other/private.js', 'package.json', 'offline/player-profiles.json']) {
    assert.equal((await get(OFFLINE_URL + file)).status, 404);
  }
  assert.equal((await get(OFFLINE_URL, 'POST')).status, 403);
});

test('only the active offline main frame can open the authorized WebSocket and receive its header', async t => {
  const { hooks, options, socket, contents, revoke } = await fixture(t);
  function check(details, authorized) {
    hooks.network(details, result => assert.equal(result.cancel, !authorized));
    hooks.headers({ ...details, requestHeaders: {} }, result =>
      assert.equal(result.requestHeaders['X-Planetfall-Offline'], authorized ? options.capability : undefined));
  }
  check(socket, true);
  for (const changes of [
    { url: 'ws://localhost:' + port + '/socket.io/' }, { url: 'ws://127.0.0.1:49234/socket.io/' },
    { url: 'ws://127.0.0.1:' + port + '/health' }, { url: 'https://planetfall.pages.dev/' },
    { url: 'http://127.0.0.1:' + port + '/socket.io/', resourceType: 'xhr' },
    { initiatorOrigin: 'null' }, { frame: { url: OFFLINE_URL } }, { webContentsId: 7 },
    { method: 'POST' }, { resourceType: 'mainFrame' },
  ]) check({ ...socket, ...changes }, false);
  for (const url of [OFFLINE_URL, OFFLINE_URL + 'assets/main.js']) {
    hooks.network({ ...socket, url, resourceType: url === OFFLINE_URL ? 'mainFrame' : 'script' },
      result => assert.equal(result.cancel, false));
  }
  assert.deepEqual(hooks.open(), { action: 'deny' });
  const frame = { isMainFrame: true, requestingUrl: OFFLINE_URL };
  assert.equal(hooks.check(contents, 'pointerLock', OFFLINE_ORIGIN, frame), true);
  assert.equal(hooks.check(contents, 'fullscreen', OFFLINE_ORIGIN, { ...frame, isMainFrame: false }), false);
  assert.equal(hooks.check(contents, 'clipboard-read', OFFLINE_ORIGIN, frame), false);
  revoke();
  hooks.network(socket, result => assert.equal(result.cancel, true));
  assert.equal(hooks.headers, null);
  assert.equal(hooks.handle, undefined);
  assert.equal(hooks.check(contents, 'pointerLock', OFFLINE_ORIGIN, frame), false);
});

test('invalid worker readiness and a window in another partition fail before installing hooks', async t => {
  const { sessions, contents, options } = await fixture(t);
  for (const changes of [{ port: 0 }, { port: 65536 }, { capability: '' }]) {
    await assert.rejects(attachOfflineSession(sessions, contents, { ...options, ...changes }), /readiness/);
  }
  await assert.rejects(attachOfflineSession(sessions, { ...contents, session: {} }, options), /dedicated session/);
});
