'use strict';

const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const root = fs.realpathSync(path.join(__dirname, '..'));
const output = path.join(root, 'dist-desktop');
const stage = path.join(output, 'offline-stage');
const { packages } = require('../package-lock.json');

function runTool(workspace, packageName, command, args, env = process.env) {
  const cwd = path.join(root, workspace);
  const manifest = require.resolve(`${packageName}/package.json`, { paths: [cwd] });
  const executable = path.resolve(path.dirname(manifest), require(manifest).bin[command]);
  execFileSync(process.execPath, [executable, ...args], { cwd, env, stdio: 'inherit' });
}

function buildGame(directory) {
  runTool('shared', 'typescript', 'tsc', ['-p', 'tsconfig.json']);
  const server = path.join(directory, 'server');
  runTool('server', 'typescript', 'tsc', ['-p', 'tsconfig.json', '--outDir', path.join(server, 'dist'), '--sourceMap', 'false']);
  fs.writeFileSync(path.join(server, 'package.json'), '{ "type": "module" }\n');

  const clientEnv = Object.fromEntries(Object.entries(process.env).filter(([name]) => !/^VITE_|^NODE_ENV$/i.test(name)));
  runTool('client', 'typescript', 'tsc', ['-p', 'tsconfig.json', '--noEmit']);
  runTool('client', 'vite', 'vite', ['build', '--configLoader', 'native', '--mode', 'desktop-offline',
    '--outDir', path.join(directory, 'client'), '--emptyOutDir', '--sourcemap', 'false'], clientEnv);
  const gameDirectory = path.join(directory, 'client');
  fs.renameSync(path.join(gameDirectory, 'play', 'index.html'), path.join(gameDirectory, 'index.html'));
  fs.rmdirSync(path.join(gameDirectory, 'play'));
}

function findDependency(parent, name) {
  for (let search = parent; search !== '.'; search = path.posix.dirname(search)) {
    if (path.posix.basename(search) === 'node_modules') continue;
    const candidate = `${search}/node_modules/${name}`;
    if (packages[candidate]) return candidate;
  }
  const candidate = `node_modules/${name}`;
  if (packages[candidate]) return candidate;
}

function copyRuntimeDependencies(directory) {
  const staged = new Set();

  function copyDependency(name, parent, optional) {
    const location = findDependency(parent, name);
    const source = location && path.join(root, location);
    if (!source || !fs.existsSync(source)) {
      if (optional) return;
      throw new Error(`Missing offline dependency ${name} required by ${parent}. Run npm ci at the repository root.`);
    }
    if (staged.has(location)) return;
    staged.add(location);
    const target = path.join(directory, location);

    if (name === '@planetfall/shared' && packages[location].resolved === 'shared') {
      const shared = path.join(root, 'shared');
      fs.mkdirSync(target, { recursive: true });
      fs.copyFileSync(path.join(shared, 'package.json'), path.join(target, 'package.json'));
      fs.cpSync(path.join(shared, 'dist'), path.join(target, 'dist'), {
        recursive: true, filter: file => !file.endsWith('.map'),
      });
    } else {
      if (packages[location].link || fs.lstatSync(source).isSymbolicLink() ||
        require(path.join(source, 'package.json')).version !== packages[location].version) {
        throw new Error(`Offline dependency ${location} differs from package-lock.json. Run npm ci at the repository root.`);
      }
      fs.cpSync(source, target, { recursive: true, filter: isRuntimeFile });
    }
    copyDependencies(location, packages[location]);
  }

  function copyDependencies(parent, metadata) {
    const { dependencies, optionalDependencies, peerDependencies, peerDependenciesMeta } = metadata;
    for (const name of Object.keys({ ...peerDependencies, ...dependencies, ...optionalDependencies })) {
      // The server loads Neon only when a hosted account provider is configured.
      if (parent === 'server' && name === '@neon/auth') continue;
      copyDependency(name, parent, Boolean(optionalDependencies?.[name] || peerDependenciesMeta?.[name]?.optional));
    }
  }

  copyDependencies('server', packages.server);
}

function isRuntimeFile(file) {
  const name = path.basename(file);
  return !/^(\.|node_modules$|__tests__$|tests?$|fixtures?$)/i.test(name) &&
    !/\.(?:spec\.[cm]?[jt]sx?|test\.[cm]?[jt]sx?|map)$/i.test(name) && !fs.lstatSync(file).isSymbolicLink();
}

function removeStage(directory) {
  if (!fs.existsSync(directory)) return;
  if (path.dirname(fs.realpathSync(directory)) !== output) {
    throw new Error(`Offline staging directory must be inside ${output}`);
  }
  fs.rmSync(directory, { recursive: true, force: true });
}

fs.mkdirSync(output, { recursive: true });
if (fs.realpathSync(output) !== output) throw new Error(`Offline build directory must be inside ${root}`);
const pending = fs.mkdtempSync(path.join(output, 'offline-stage-'));
try {
  buildGame(pending);
  copyRuntimeDependencies(pending);
  fs.copyFileSync(path.join(__dirname, 'offline-worker.cjs'), path.join(pending, 'offline-worker.cjs'));
  removeStage(stage);
  fs.renameSync(pending, stage);
  console.log(`Staged Planetfall's offline runtime at ${stage}`);
} finally {
  removeStage(pending);
}
