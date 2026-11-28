'use strict';
const { execFileSync } = require('node:child_process');
const fs = require('node:fs/promises');
const path = require('node:path');
const { version } = require('./package.json');

const gitOptions = { cwd: path.resolve(__dirname, '..'), encoding: 'utf8' };
const sourcePaths = ['client', 'desktop', 'server', 'shared', 'package.json', 'package-lock.json',
  'tsconfig.base.json', 'THIRD_PARTY_NOTICES.md'];
const sourceChanges = execFileSync('git', ['status', '--porcelain', '--untracked-files=normal', '--', ...sourcePaths], gitOptions);

async function verifyOfflineResources({ appOutDir }) {
  const stage = path.resolve(__dirname, '../dist-desktop/offline-stage');
  const packaged = path.join(appOutDir, 'resources', 'offline');
  const files = await fs.readdir(stage, { recursive: true, withFileTypes: true });
  for (const file of files) {
    if (!file.isFile()) continue;
    const relative = path.relative(stage, path.join(file.parentPath, file.name));
    try {
      await fs.access(path.join(packaged, relative));
    } catch (error) {
      throw new Error(`Missing packaged offline runtime file: ${relative}`, { cause: error });
    }
  }
}

module.exports = {
  appId: 'games.planetfall.desktop', productName: 'Planetfall',
  directories: { app: '.', output: `../dist-desktop/v${version}`, buildResources: 'assets' },
  files: ['main.cjs', 'policy.cjs', 'offline-session.cjs', 'offline-runtime.cjs', 'preload.cjs',
    'launcher-preload.cjs', 'launcher.html', 'launcher.css', 'assets/planetfall.ico', 'assets/launcher-astronaut.png', 'package.json'],
  extraResources: [
    { from: '../dist-desktop/offline-stage', to: 'offline', filter: ['**/*', '!node_modules{,/**}'] },
    // electron-builder skips a source directory's top-level node_modules during its general copy.
    { from: '../dist-desktop/offline-stage/node_modules', to: 'offline/node_modules', filter: ['**/*'] },
  ],
  extraFiles: [{ from: '../THIRD_PARTY_NOTICES.md', to: 'THIRD_PARTY_NOTICES.md' }],
  afterPack: verifyOfflineResources,
  asar: true, npmRebuild: false, publish: null,
  extraMetadata: {
    planetfallSourceRevision: execFileSync('git', ['rev-parse', 'HEAD'], gitOptions).trim(),
    planetfallSourceDirty: Boolean(sourceChanges.trim()),
  },
  win: { target: [{ target: 'nsis', arch: ['x64'] }, { target: 'portable', arch: ['x64'] }],
    icon: 'assets/planetfall.ico', executableName: 'Planetfall', requestedExecutionLevel: 'asInvoker' },
  nsis: { oneClick: false, perMachine: false, allowElevation: false, allowToChangeInstallationDirectory: true,
    createDesktopShortcut: true, createStartMenuShortcut: true, shortcutName: 'Planetfall',
    artifactName: 'Planetfall-${version}-Setup-${arch}.${ext}', deleteAppDataOnUninstall: false },
  portable: { artifactName: 'Planetfall-${version}-Portable-${arch}.${ext}' },
};
