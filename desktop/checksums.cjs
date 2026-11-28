'use strict';

const { createHash } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { version } = require('./package.json');

async function writeChecksums() {
  const directory = path.resolve(__dirname, '..', 'dist-desktop', `v${version}`);
  const lines = [];
  for (const kind of ['Setup', 'Portable']) {
    const filename = `Planetfall-${version}-${kind}-x64.exe`;
    const hash = createHash('sha256');
    for await (const chunk of fs.createReadStream(path.join(directory, filename))) hash.update(chunk);
    lines.push(`${hash.digest('hex')}  ${filename}`);
  }
  const output = path.join(directory, `SHA256SUMS-v${version}.txt`);
  fs.writeFileSync(output, `${lines.join('\n')}\n`);
  console.log(`Wrote ${output}`);
}

writeChecksums().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
