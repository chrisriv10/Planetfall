'use strict';
const { randomBytes } = require('node:crypto');
const path = require('node:path');
const { Worker } = require('node:worker_threads');

function offlineRuntimePaths(app, resourcesPath) {
  const directory = app.isPackaged ? path.join(resourcesPath, 'offline') : path.join(__dirname, '..', 'dist-desktop', 'offline-stage');
  return {
    workerEntry: path.join(directory, 'offline-worker.cjs'),
    serverEntry: path.join(directory, 'server', 'dist', 'app.js'),
    clientDirectory: path.join(directory, 'client'),
    profileFile: path.join(app.getPath('userData'), 'offline', 'player-profiles.json'),
  };
}

function startOfflineRuntime({ workerEntry, serverEntry, profileFile }, onFailure, { startTimeout = 30000, stopTimeout = 5000 } = {}) {
  const capability = randomBytes(32).toString('hex');
  const worker = new Worker(workerEntry, {
    env: { NODE_ENV: 'production' },
    execArgv: [],
    workerData: { serverEntry, profileFile, capability },
  });
  const { promise: ready, resolve: publishReady, reject: rejectReady } = Promise.withResolvers();
  const { promise: exit, resolve: publishExit } = Promise.withResolvers();
  let started = false;
  let failed = false;
  let exited = false;
  let flushed = false;
  let stopping;
  const startupTimer = setTimeout(() => fail(new Error('The local server took too long to start.')), startTimeout);

  function fail(error) {
    if (stopping || failed) return;
    failed = true;
    if (started) onFailure(error);
    else rejectReady(error);
    void stop();
  }

  worker.on('message', message => {
    if (message.type === 'stopped') flushed = true;
    if (stopping || failed) return;
    if (message.type === 'failed') {
      fail(new Error(started ? 'The local server stopped unexpectedly.' : 'The local server could not start.'));
    } else if (message.type === 'ready' && !started) {
      if (!Number.isInteger(message.port) || message.port < 1 || message.port > 65535) {
        fail(new Error('The local server did not return a valid connection.'));
        return;
      }
      started = true;
      clearTimeout(startupTimer);
      publishReady({ port: message.port, capability });
    }
  });
  worker.on('error', () => fail(new Error(started ? 'The local server stopped unexpectedly.' : 'The local server could not start.')));
  worker.on('exit', code => {
    exited = true;
    publishExit(code);
    fail(new Error(started ? 'The local server stopped unexpectedly.' : 'The local server could not start.'));
  });

  function stop() {
    if (stopping) return stopping;
    clearTimeout(startupTimer);
    if (!started && !failed) rejectReady(new Error('Offline startup was cancelled.'));
    stopping = stopAndJoin();
    return stopping;
  }

  async function stopAndJoin() {
    let timer;
    try {
      if (!exited) worker.postMessage({ type: 'stop' });
      const deadline = new Promise(resolve => { timer = setTimeout(() => resolve(false), stopTimeout); });
      const saved = await Promise.race([exit.then(code => code === 0 && flushed), deadline]);
      if (!exited) await worker.terminate();
      return saved;
    } finally {
      clearTimeout(timer);
    }
  }

  return { ready, stop };
}

module.exports = { offlineRuntimePaths, startOfflineRuntime };
