'use strict';
const { app, BrowserWindow, ipcMain, Menu, protocol, session, shell } = require('electron');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { PRODUCTION_URL, approvedNetwork, approvedNavigation, windowOptions } = require('./policy.cjs');
const { OFFLINE_PARTITION, OFFLINE_URL, attachOfflineSession, registerOfflineScheme } = require('./offline-session.cjs');
const { offlineRuntimePaths, startOfflineRuntime } = require('./offline-runtime.cjs');

const LAUNCHER_PARTITION = 'planetfall-launcher';
const LAUNCHER_URL = pathToFileURL(path.join(__dirname, 'launcher.html')).href;
const LAUNCHER_CSS = pathToFileURL(path.join(__dirname, 'launcher.css')).href;
const LAUNCHER_ASTRONAUT = pathToFileURL(path.join(__dirname, 'assets', 'launcher-astronaut.png')).href;
const LAUNCHER_ACTION = 'planetfall:launcher-action';
const LAUNCHER_STATE = 'planetfall:launcher-state';
const STATUS = {
  menu: ['Ready to play', ''],
  'offline-starting': ['Starting offline game', ''],
  'offline-loading': ['Loading offline game', ''],
  'offline-opening': ['Connecting to the local game', ''],
  'offline-error': ["Couldn't start offline play", 'Try again.'],
  'online-connecting': ['Connecting', ''],
  'online-error': ['Connection unavailable', 'Check your connection and try again.'],
  'offline-stopping': ['Closing offline game', 'Saving your progress…'],
  'offline-save-error': ['Save interrupted', 'Your latest offline progress may not have been saved.'],
};

let launcher;
let active;
let retryMode;
let status = { state: 'menu', title: STATUS.menu[0], message: STATUS.menu[1], busy: false, retry: false, canReturn: false };
let quitting = false;
let quitApproved = false;

app.setName('Planetfall');
app.enableSandbox();
registerOfflineScheme(protocol);
app.setAppUserModelId('games.planetfall.desktop');

if (!app.requestSingleInstanceLock()) {
  quitApproved = true;
  app.quit();
} else {
  app.on('second-instance', () => {
    const window = active?.visible ? active.window : launcher;
    if (!window || window.isDestroyed()) return;
    if (window.isMinimized()) window.restore();
    window.focus();
  });
  app.on('before-quit', event => {
    if (quitApproved) return;
    if (!active) {
      quitApproved = true;
      return;
    }
    event.preventDefault();
    if (quitting) return;
    quitting = true;
    const attempt = active;
    void release(attempt).then(saved => {
      if (!saved && attempt.mode === 'offline' && attempt.visible && launcher && !launcher.isDestroyed()) {
        quitting = false;
        setStatus('offline-save-error', { canReturn: true });
        showLauncher();
        return;
      }
      quitApproved = true;
      app.quit();
    });
  });
  app.on('window-all-closed', () => app.quit());
  app.whenReady().then(initialize);
}

function initialize() {
  secureOnlineSession();
  const local = session.fromPartition(LAUNCHER_PARTITION);
  local.setPermissionRequestHandler((_sender, _permission, reply) => reply(false));
  local.setPermissionCheckHandler(() => false);
  local.on('will-download', deny);
  local.webRequest.onBeforeRequest((details, reply) => {
    const own = launcher && details.webContentsId === launcher.webContents.id && details.method === 'GET';
    const document = details.resourceType === 'mainFrame' && details.url === LAUNCHER_URL;
    const stylesheet = details.resourceType === 'stylesheet' && details.url === LAUNCHER_CSS;
    const astronaut = details.resourceType === 'image' && details.url === LAUNCHER_ASTRONAUT;
    reply({ cancel: !(own && (document || stylesheet || astronaut)) });
  });

  launcher = createWindow(LAUNCHER_PARTITION, 'launcher-preload.cjs');
  const contents = launcher.webContents;
  contents.on('will-frame-navigate', deny);
  contents.on('will-redirect', deny);
  contents.on('did-finish-load', publishStatus);
  launcher.once('ready-to-show', () => launcher?.show());
  launcher.on('closed', () => { launcher = undefined; });
  ipcMain.on(LAUNCHER_ACTION, (event, action) => {
    if (!launcher || launcher.isDestroyed() || !launcher.isVisible() ||
        event.sender !== contents || event.senderFrame !== contents.mainFrame || event.senderFrame.url !== LAUNCHER_URL) return;
    if (action === 'offline' || action === 'online') void launch(action);
    if (action === 'retry' && retryMode) void launch(retryMode);
    if (action === 'menu') void returnToLauncher();
  });
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    { label: 'Planetfall', submenu: [
      { id: 'desktop-return', label: 'Return to desktop menu', accelerator: 'CmdOrCtrl+Shift+M', click: () => void returnToLauncher() },
      { label: 'Retry / reload game', accelerator: 'CmdOrCtrl+R', click: () => void reloadGame() },
      { label: 'Open browser version', click: () => { void shell.openExternal(PRODUCTION_URL).catch(() => {}); } },
      { type: 'separator' }, { role: 'quit' },
    ] },
    { label: 'View', submenu: [{ role: 'togglefullscreen', accelerator: 'F11' }, { role: 'minimize' }] },
  ]));
  return launcher.loadURL(LAUNCHER_URL);
}

function deny(event) { event.preventDefault(); }

function createWindow(partition, preload) {
  const window = new BrowserWindow({
    ...windowOptions,
    icon: path.join(__dirname, 'assets', 'planetfall.ico'),
    webPreferences: { ...windowOptions.webPreferences, partition, ...(preload && { preload: path.join(__dirname, preload) }) },
  });
  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  window.webContents.on('will-attach-webview', deny);
  window.on('close', event => {
    if (quitApproved) return;
    deny(event);
    app.quit();
  });
  return window;
}

function secureOnlineSession() {
  const guest = session.fromPartition(windowOptions.webPreferences.partition);
  const onlineWindow = () => active?.mode === 'online' && !active.ending ? active.window : undefined;
  const trustedFrame = (contents, details) => {
    const window = onlineWindow();
    return !!window && !window.isDestroyed() && contents === window.webContents && details?.isMainFrame === true &&
      approvedNavigation(details.requestingUrl) && approvedNavigation(contents.getURL());
  };
  const canCapture = (contents, permission, details) => ['pointerLock', 'fullscreen'].includes(permission) && trustedFrame(contents, details);
  guest.setPermissionRequestHandler((contents, permission, callback, details) => {
    if (permission !== 'clipboard-sanitized-write') return callback(canCapture(contents, permission, details));
    if (!trustedFrame(contents, details) || !onlineWindow().isFocused()) return callback(false);
    // Require transient user activation from the trusted frame in an isolated world.
    contents.executeJavaScriptInIsolatedWorld(999, [{ code: 'navigator.userActivation.isActive' }], false)
      .then(value => callback(value === true && trustedFrame(contents, details) && onlineWindow().isFocused()), () => callback(false));
  });
  guest.setPermissionCheckHandler((contents, permission, _origin, details) => canCapture(contents, permission, details));
  guest.on('will-download', deny);
  guest.webRequest.onBeforeRequest((details, reply) => reply({ cancel: !approvedNetwork(details.url) }));
}

function setStatus(state, { message, busy = false, retry = false, canReturn = false } = {}) {
  const [title, defaultMessage] = STATUS[state];
  status = { state, title, message: message ?? defaultMessage, busy, retry, canReturn };
  publishStatus();
}

function publishStatus() {
  if (launcher && !launcher.isDestroyed()) launcher.webContents.send(LAUNCHER_STATE, status);
}

function showLauncher() {
  if (!launcher || launcher.isDestroyed()) return;
  if (launcher.isMinimized()) launcher.restore();
  launcher.show();
  launcher.focus();
}

async function launch(mode) {
  if (active || quitting) return;
  retryMode = undefined;
  const attempt = { mode };
  active = attempt;
  setStatus(mode === 'offline' ? 'offline-starting' : 'online-connecting', { busy: true, canReturn: true });
  try {
    if (mode === 'offline') {
      const paths = offlineRuntimePaths(app, process.resourcesPath);
      attempt.runtime = startOfflineRuntime(paths, () => void failed(attempt, 'The local server stopped unexpectedly.'));
      const connection = await attempt.runtime.ready;
      if (attempt.ending) return;
      setStatus('offline-loading', { busy: true, canReturn: true });
      attempt.window = createGameWindow(attempt);
      attempt.binding = attachOfflineSession(session, attempt.window.webContents, { ...paths, ...connection });
      await attempt.binding;
      if (attempt.ending) return;
      await attempt.window.loadURL(OFFLINE_URL);
      if (attempt.ending) return;
      setStatus('offline-opening', { busy: true, canReturn: true });
      if (!await waitForOfflineConnection(attempt.window.webContents)) {
        throw new Error('The local game did not connect to its server. Check your installation and retry.');
      }
    } else {
      attempt.window = createGameWindow(attempt);
      await attempt.window.loadURL(PRODUCTION_URL);
    }
    if (attempt.ending) return;
    attempt.visible = true;
    attempt.window.show();
    attempt.window.focus();
    launcher?.hide();
  } catch (error) {
    if (attempt.ending) return;
    const message = mode === 'offline' && error instanceof Error && error.message.startsWith('The local')
      ? error.message : undefined;
    await failed(attempt, message);
  }
}

function createGameWindow(attempt) {
  const online = attempt.mode === 'online';
  const window = createWindow(online ? windowOptions.webPreferences.partition : OFFLINE_PARTITION, online ? 'preload.cjs' : undefined);
  const contents = window.webContents;
  if (online) {
    const checkNavigation = (event, url) => { if (!approvedNavigation(url)) deny(event); };
    contents.on('will-frame-navigate', event => checkNavigation(event, event.url));
    contents.on('will-redirect', checkNavigation);
  }
  contents.on('did-fail-load', (_event, code, _description, _url, mainFrame) => {
    if (mainFrame && code !== -3) void failed(attempt);
  });
  contents.on('render-process-gone', () => void failed(attempt, 'The game closed unexpectedly. You can retry.'));
  return window;
}

function waitForOfflineConnection(contents) {
  // Wait for the production client to receive its authoritative Socket.IO connection.
  return contents.executeJavaScriptInIsolatedWorld(999, [{ code: `new Promise(resolve => {
    const ready = () => document.body.dataset.offlineGame === 'true' &&
      document.querySelector('#connection-pill.online') !== null;
    if (ready()) { resolve(true); return; }
    // Module evaluation awaits game.init() before account.start() opens the socket.
    // Bound cold asset loading separately from the existing connection deadline.
    let connecting = false;
    let timer = setTimeout(() => finish(false), 30000);
    function check() {
      if (ready()) return finish(true);
      if (!connecting && document.body.dataset.offlineConnecting === "true") {
        connecting = true;
        clearTimeout(timer);
        timer = setTimeout(() => finish(false), 12000);
      }
    }
    const observer = new MutationObserver(check);
    function finish(value) { clearTimeout(timer); observer.disconnect(); resolve(value); }
    observer.observe(document.body, { attributes: true, subtree: true, childList: true });
    check();
  })` }], false);
}

async function failed(attempt, message) {
  if (attempt.ending || quitting) return;
  if (attempt.visible) showLauncher();
  await release(attempt);
  if (quitting) return;
  retryMode = attempt.mode;
  setStatus(attempt.mode + '-error', { message, retry: true, canReturn: true });
  showLauncher();
}

async function returnToLauncher() {
  if (quitting || active?.ending) return;
  const attempt = active;
  retryMode = undefined;
  showLauncher();
  if (attempt?.runtime) setStatus('offline-stopping', { busy: true });
  const saved = !attempt || await release(attempt);
  if (!quitting) setStatus(saved ? 'menu' : 'offline-save-error', { canReturn: !saved });
}

async function reloadGame() {
  if (quitting || active?.ending) return;
  const mode = active?.mode ?? retryMode;
  if (!mode) return;
  await returnToLauncher();
  if (status.state !== 'offline-save-error') await launch(mode);
}

function release(attempt) {
  if (attempt.ending) return attempt.ending;
  attempt.ending = (async () => {
    // During cancellation, let an in-flight installation resolve so no older
    // session can install hooks after the next launch has begun.
    const revoke = await attempt.binding?.catch(() => {});
    revoke?.();
    if (attempt.window && !attempt.window.isDestroyed()) attempt.window.destroy();
    return attempt.runtime ? await attempt.runtime.stop().catch(() => false) : true;
  })().finally(() => {
    if (active === attempt) active = undefined;
  });
  return attempt.ending;
}
