#!/usr/bin/env node
import { execSync } from 'child_process';
import { readFileSync, writeFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const root = dirname(fileURLToPath(import.meta.url));
const bump = process.argv[2] ?? 'patch';

function read(rel) { return JSON.parse(readFileSync(join(root, rel), 'utf8')); }
function write(rel, obj) { writeFileSync(join(root, rel), JSON.stringify(obj, null, 2) + '\n'); }
function run(cmd) { execSync(cmd, { cwd: root, stdio: 'inherit' }); }

run(`npm version ${bump} --no-git-tag-version`);
const { version } = read('package.json');
console.log(`\nBumping all files to ${version}...\n`);

const market = read('.claude-plugin/marketplace.json');
market.plugins[0].version = version;
write('.claude-plugin/marketplace.json', market);

const plugin = read('.claude-plugin/plugin.json');
plugin.version = version;
write('.claude-plugin/plugin.json', plugin);

const skillPath = join(root, 'skills/image-search/SKILL.md');
const skill = readFileSync(skillPath, 'utf8');
writeFileSync(skillPath, skill.replace(/version: "[\d.]+"/, `version: "${version}"`));

run(`git add -A`);
run(`git commit -m "Release v${version}"`);
run(`git tag v${version}`);
run(`git push && git push --tags`);

run(`node pack.mjs`);

console.log(`\n✅ Released duckduckgo-images v${version}\n`);
