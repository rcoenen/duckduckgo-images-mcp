#!/usr/bin/env node
/**
 * DuckDuckGo Images MCP Server
 * Tools: ddg_search_images, ddg_download_image
 * Also spawns the HTTP sidecar on port 3456 for subagent access.
 */
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';
import { spawn } from 'child_process';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { searchImages, downloadImage } from './ddg.mjs';

// ── start HTTP sidecar ────────────────────────────────────────────────────
const __dir = dirname(fileURLToPath(import.meta.url));
const sidecar = spawn(process.execPath, [join(__dir, 'http-server.mjs')], {
  detached: false,
  stdio: 'ignore',
});
sidecar.unref();

// ── MCP server ────────────────────────────────────────────────────────────
const server = new McpServer({
  name: 'duckduckgo-images',
  version: '0.1.0',
});

server.tool(
  'ddg_search_images',
  'Search DuckDuckGo for images. Returns a list of image URLs with titles and dimensions.',
  {
    query: z.string().describe('Search query'),
    count: z.number().optional().describe('Number of results to return (default: 10, max: 20)'),
  },
  async ({ query, count = 10 }) => {
    const results = await searchImages(query, count);
    const lines = results.map((r, i) =>
      `${i + 1}. ${r.title}\n   URL: ${r.url}\n   Size: ${r.width}×${r.height} | Source: ${r.source}`
    );
    return { content: [{ type: 'text', text: lines.join('\n\n') || 'No results found' }] };
  }
);

server.tool(
  'ddg_download_image',
  'Download an image from a URL to /tmp/ddg-images/. Returns the local file path.',
  {
    url:      z.string().describe('Image URL to download'),
    filename: z.string().optional().describe('Output filename (default: derived from URL)'),
  },
  async ({ url, filename }) => {
    const outPath = await downloadImage(url, filename);
    return { content: [{ type: 'text', text: `Downloaded to: ${outPath}` }] };
  }
);

const transport = new StdioServerTransport();
await server.connect(transport);
