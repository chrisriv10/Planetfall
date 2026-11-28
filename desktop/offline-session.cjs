'use strict';
const fs = require('node:fs/promises');
const path = require('node:path');

const OFFLINE_ORIGIN = 'planetfall://offline';
const OFFLINE_URL = OFFLINE_ORIGIN + '/';
const OFFLINE_PARTITION = 'persist:planetfall-offline';

function registerOfflineScheme(protocol) {
  protocol.registerSchemesAsPrivileged([{ scheme: 'planetfall', privileges: {
    standard: true, secure: true, supportFetchAPI: true, corsEnabled: true,
  } }]);
}

const mimeTypes = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript',
  '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.png': 'image/png',
  '.ogg': 'audio/ogg', '.wav': 'audio/wav', '.woff2': 'font/woff2', '.wasm': 'application/wasm',
};

// Only installed, regular game files become URL entries. Renderer paths never
// become filesystem paths. Ignore symlinks, Vite source maps and build metadata.
async function indexClientFiles(clientDirectory) {
  const files = new Map();
  async function scan(directory, prefix) {
    for (const entry of await fs.readdir(directory, { withFileTypes: true })) {
      const name = prefix + entry.name;
      const diskPath = path.join(directory, entry.name);
      if (entry.isDirectory() && /^(assets|audio)(\/|$)/.test(name)) {
        await scan(diskPath, name + '/');
      } else if (entry.isFile() && (
        ['index.html', 'favicon.svg', 'favicon.ico', 'apple-touch-icon.png'].includes(name) ||
        /^assets\/[\w./-]+\.(js|css|png|svg|woff2|wasm)$/.test(name) ||
        /^audio\/[\w./-]+\.(ogg|wav)$/.test(name)
      )) {
        files.set(name === 'index.html' ? OFFLINE_URL : OFFLINE_URL + name, diskPath);
      }
    }
  }
  await scan(clientDirectory, '');
  if (!files.has(OFFLINE_URL)) throw new Error('The installed offline game is missing index.html.');
  return files;
}

async function attachOfflineSession(sessions, contents, { clientDirectory, port, capability }) {
  if (!Number.isInteger(port) || port < 1 || port > 65535 || typeof capability !== 'string' ||
      !/^[a-f0-9]{64}$/.test(capability)) throw new Error('Invalid offline server readiness data.');
  const offline = sessions.fromPartition(OFFLINE_PARTITION);
  if (contents.session !== offline) throw new Error('Offline gameplay requires its dedicated session.');
  const files = await indexClientFiles(clientDirectory);
  const serverUrl = 'http://127.0.0.1:' + port;
  const socketUrl = 'ws://127.0.0.1:' + port + '/socket.io/';
  const configUrl = OFFLINE_URL + 'runtime.json';
  const csp = [
    "default-src 'none'", "script-src 'self' 'wasm-unsafe-eval'", "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data:", "font-src 'self'", "media-src 'self'", "connect-src 'self' " + socketUrl,
    "frame-ancestors 'none'", "base-uri 'none'", "form-action 'none'",
  ].join('; ');
  const headers = { 'Content-Security-Policy': csp, 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-store' };
  let active = true;
  const contentsId = contents.id;
  const gameFrame = details => active && !contents.isDestroyed() && details.webContentsId === contentsId &&
    details.initiatorOrigin === OFFLINE_ORIGIN && details.frame === contents.mainFrame &&
    details.frame.url === OFFLINE_URL;
  const gameSocket = details => details.resourceType === 'webSocket' && details.method === 'GET' &&
    (details.url === socketUrl || details.url.startsWith(socketUrl + '?')) && gameFrame(details);
  await offline.setProxy({ mode: 'direct' });
  offline.protocol.handle('planetfall', async request => {
    if (!active || request.method !== 'GET') return new Response(null, { status: 403 });
    if (request.url === configUrl) return Response.json({ serverUrl }, { headers });
    const file = files.get(request.url);
    if (!file) return new Response(null, { status: 404 });
    try {
      return new Response(await fs.readFile(file), { headers: { ...headers, 'Content-Type': mimeTypes[path.extname(file)] } });
    } catch {
      return new Response(null, { status: 404 });
    }
  });
  offline.webRequest.onBeforeRequest((details, reply) => {
    const document = details.resourceType === 'mainFrame' && details.url === OFFLINE_URL;
    const asset = details.resourceType !== 'mainFrame' && details.resourceType !== 'subFrame' &&
      (files.has(details.url) || details.url === configUrl) && details.initiatorOrigin === OFFLINE_ORIGIN;
    const local = active && details.webContentsId === contentsId && details.method === 'GET' && (document || asset);
    reply({ cancel: !(local || gameSocket(details)) });
  });
  offline.webRequest.onBeforeSendHeaders((details, reply) => {
    if (gameSocket(details)) details.requestHeaders['X-Planetfall-Offline'] = capability;
    reply({ requestHeaders: details.requestHeaders });
  });

  const canCapture = (sender, permission, details) => active && sender === contents && !contents.isDestroyed() && details?.isMainFrame &&
    details.requestingUrl === OFFLINE_URL && contents.getURL() === OFFLINE_URL &&
    ['fullscreen', 'pointerLock'].includes(permission);
  offline.setPermissionRequestHandler((sender, permission, reply, details) => reply(canCapture(sender, permission, details)));
  offline.setPermissionCheckHandler((sender, permission, _origin, details) => canCapture(sender, permission, details));
  const deny = event => event.preventDefault();
  offline.on('will-download', deny);
  contents.setWindowOpenHandler(() => ({ action: 'deny' }));
  contents.on('will-attach-webview', deny);
  contents.on('will-frame-navigate', event => {
    if (!active || !event.isMainFrame || event.url !== OFFLINE_URL) event.preventDefault();
  });
  contents.on('will-redirect', deny);

  // The owner revokes admission before disposing the worker and game window.
  // Leave the partition closed between sessions, including after a worker crash.
  return function revoke() {
    if (!active) return;
    active = false;
    offline.protocol.unhandle('planetfall');
    offline.webRequest.onBeforeRequest((_details, reply) => reply({ cancel: true }));
    offline.webRequest.onBeforeSendHeaders(null);
    offline.setPermissionRequestHandler((_sender, _permission, reply) => reply(false));
    offline.setPermissionCheckHandler(() => false);
    offline.removeListener('will-download', deny);
  };
}

module.exports = { OFFLINE_ORIGIN, OFFLINE_URL, OFFLINE_PARTITION, registerOfflineScheme, attachOfflineSession };
