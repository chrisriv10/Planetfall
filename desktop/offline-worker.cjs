'use strict';
const { parentPort, workerData } = require('node:worker_threads');
const { pathToFileURL } = require('node:url');

let server;
let initialized = false;
let stopRequested = false;

async function stop() {
  try {
    await server?.close();
    parentPort.postMessage({ type: 'stopped' });
  } catch {
    parentPort.postMessage({ type: 'failed' });
    process.exitCode = 1;
  } finally {
    parentPort.close();
  }
}

parentPort.once('message', message => {
  if (message?.type !== 'stop') return;
  stopRequested = true;
  if (initialized) void stop();
});

async function start() {
  try {
    const { serverEntry, profileFile, capability } = workerData;
    const { createPlanetfallServer } = await import(pathToFileURL(serverEntry).href);
    server = await createPlanetfallServer({ offline: { profileFile, capability } });
    if (!stopRequested) {
      const { port } = await server.listen();
      if (!stopRequested) parentPort.postMessage({ type: 'ready', port });
    }
    initialized = true;
    if (stopRequested) await stop();
  } catch {
    parentPort.postMessage({ type: 'failed' });
    process.exitCode = 1;
    await stop();
  }
}

void start();
