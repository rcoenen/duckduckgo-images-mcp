#!/usr/bin/env node
import { execSync } from 'child_process';
import { existsSync, mkdirSync, rmSync, cpSync, statSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import archiver from 'archiver';
import { createWriteStream } from 'fs';

const root = dirname(fileURLToPath(import.meta.url));
const tmp = join(root, '.pack-tmp');
const outZip = join(root, 'duckduckgo-images-plugin.zip');

if (existsSync(tmp)) rmSync(tmp, { recursive: true });
mkdirSync(tmp, { recursive: true });

const include = ['package.json', 'mcp-server.mjs', '.mcp.json', '.claude-plugin'];
for (const item of include) {
  const src = join(root, item);
  if (existsSync(src)) cpSync(src, join(tmp, item), { recursive: true });
}

console.log('Installing production dependencies...');
execSync('npm install --omit=dev', { cwd: tmp, stdio: 'inherit' });

console.log('Creating ZIP...');
await new Promise((resolve, reject) => {
  const output = createWriteStream(outZip);
  const archive = archiver('zip', { zlib: { level: 6 } });
  output.on('close', resolve);
  archive.on('error', reject);
  archive.pipe(output);
  archive.directory(tmp, false);
  archive.finalize();
});

rmSync(tmp, { recursive: true });
const size = Math.round(statSync(outZip).size / 1024);
console.log(`\n✅ duckduckgo-images-plugin.zip (${size} KB)`);
console.log('   Upload via: Claude Desktop → Browse plugins → Upload local plugin\n');
