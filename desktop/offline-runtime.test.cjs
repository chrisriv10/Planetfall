'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { startOfflineRuntime, offlineRuntimePaths } = require('./offline-runtime.cjs');

async function fixture(t, source) {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'planetfall-worker-'));
  t.after(() => fs.rm(directory, { recursive: true, force: true }));
  const serverEntry = path.join(directory, 'app.mjs');
  const profileFile = path.join(directory, 'profile.json');
  await fs.writeFile(serverEntry, source);
  return { workerEntry: path.join(__dirname, 'offline-worker.cjs'), serverEntry, profileFile };
}

test('runtime loads files from the staged or installed directories and saves under userData', () => {
  const userData = path.resolve('local-profile');
  const resources = path.resolve('installed-resources');
  const installed = offlineRuntimePaths({ isPackaged: true, getPath: name => {
    assert.equal(name, 'userData');
    return userData;
  } }, resources);
  assert.equal(installed.workerEntry, path.join(resources, 'offline', 'offline-worker.cjs'));
  assert.equal(installed.serverEntry, path.join(resources, 'offline', 'server', 'dist', 'app.js'));
  assert.equal(installed.clientDirectory, path.join(resources, 'offline', 'client'));
  assert.equal(installed.profileFile, path.join(userData, 'offline', 'player-profiles.json'));
  const development = offlineRuntimePaths({ getPath: () => userData });
  assert.equal(development.workerEntry, path.resolve(__dirname, '..', 'dist-desktop', 'offline-stage', 'offline-worker.cjs'));
  assert.equal(development.profileFile, installed.profileFile);
});

test('worker announces readiness, flushes the profile and releases its loopback listener', async t => {
  const configuration = await fixture(t, `
    import { createServer } from 'node:http';
    import { writeFile } from 'node:fs/promises';
    export async function createPlanetfallServer({ offline }) {
      if (process.env.NODE_ENV !== 'production' || process.env.DATABASE_URL) throw Error('Unexpected environment');
      const server = createServer((_request, response) => response.end('ready'));
      return {
        async listen() {
          await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
          return { port: server.address().port };
        },
        async close() {
          await writeFile(offline.profileFile, JSON.stringify({ saved: true }));
          await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
        },
      };
    }
  `);
  const failures = [];
  const runtime = startOfflineRuntime(configuration, error => failures.push(error));
  t.after(() => runtime.stop());
  const { port, capability } = await runtime.ready;
  assert.match(capability, /^[a-f0-9]{64}$/);
  const endpoint = 'http://127.0.0.1:' + port + '/';
  const response = await fetch(endpoint);
  assert.equal(await response.text(), 'ready');
  const stopping = runtime.stop();
  assert.equal(runtime.stop(), stopping);
  assert.equal(await stopping, true);
  assert.deepEqual(JSON.parse(await fs.readFile(configuration.profileFile, 'utf8')), { saved: true });
  await assert.rejects(fetch(endpoint));
  assert.deepEqual(failures, []);
});

test('worker startup failure rejects readiness and joins', async t => {
  const configuration = await fixture(t, `throw new Error('server unavailable');`);
  const failures = [];
  const runtime = startOfflineRuntime(configuration, error => failures.push(error));
  await assert.rejects(runtime.ready, /could not start/);
  assert.equal(await runtime.stop(), false);
  assert.deepEqual(failures, []);
});

test('cancelled startup never publishes a late connection and still closes the initialized server', async t => {
  const configuration = await fixture(t, `
    import { setTimeout } from 'node:timers/promises';
    import { writeFile } from 'node:fs/promises';
    export async function createPlanetfallServer({ offline }) {
      await setTimeout(100);
      return {
        async listen() { throw Error('Cancelled startup opened a listener'); },
        async close() { await writeFile(offline.profileFile, 'closed'); },
      };
    }
  `);
  const failures = [];
  const runtime = startOfflineRuntime(configuration, error => failures.push(error));
  const stopped = runtime.stop();
  await assert.rejects(runtime.ready, /cancelled/);
  assert.equal(await stopped, true);
  assert.equal(await fs.readFile(configuration.profileFile, 'utf8'), 'closed');
  assert.deepEqual(failures, []);
});

test('startup deadline terminates a stalled worker', async t => {
  const configuration = await fixture(t, `
    export async function createPlanetfallServer() { return new Promise(() => {}); }
  `);
  const failures = [];
  const runtime = startOfflineRuntime(configuration, error => failures.push(error), { startTimeout: 100, stopTimeout: 100 });
  await assert.rejects(runtime.ready, /too long to start/);
  assert.equal(await runtime.stop(), false);
  assert.deepEqual(failures, []);
});

test('worker exit after readiness reports one failure and no save confirmation', async t => {
  const configuration = await fixture(t, `
    export async function createPlanetfallServer() {
      return {
        async listen() { setTimeout(() => process.exit(1), 80); return { port: 49321 }; },
        async close() { throw Error('Unexpected shutdown'); },
      };
    }
  `);
  const failure = Promise.withResolvers();
  const runtime = startOfflineRuntime(configuration, failure.resolve);
  t.after(() => runtime.stop());
  assert.equal((await runtime.ready).port, 49321);
  assert.match((await failure.promise).message, /stopped unexpectedly/);
  assert.equal(await runtime.stop(), false);
});
