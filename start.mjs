#!/usr/bin/env node
/**
 * Entry point — installs dependencies if needed, then starts the MCP server.
 */
import { execSync } from 'child_process';
import { existsSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const root = dirname(fileURLToPath(import.meta.url));

if (!existsSync(join(root, 'node_modules'))) {
  execSync('npm install --production --silent', { cwd: root, stdio: 'inherit' });
}

await import('./mcp-server.mjs');
