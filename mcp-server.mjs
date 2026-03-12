#!/usr/bin/env node
/**
 * DuckDuckGo Images MCP Server
 * Tools: ddg_search_images, ddg_download_image
 */
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';
import { createWriteStream, mkdirSync } from 'fs';
import { pipeline } from 'stream/promises';

const server = new McpServer({
  name: 'duckduckgo-images',
  version: '0.1.0',
});

async function getDDGToken(query) {
  const res = await fetch(
    `https://duckduckgo.com/?q=${encodeURIComponent(query)}&iax=images&ia=images`,
    { headers: { 'User-Agent': 'Mozilla/5.0' } }
  );
  const html = await res.text();
  const match = html.match(/vqd=(['"])([\d-]+)\1/);
  if (!match) throw new Error('Could not get DuckDuckGo vqd token');
  return match[2];
}

// ── search ───────────────────────────────────────────────────────────────
server.tool(
  'ddg_search_images',
  'Search DuckDuckGo for images. Returns a list of image URLs with titles.',
  {
    query:  z.string().describe('Search query'),
    count:  z.number().optional().describe('Number of results to return (default: 10, max: 20)'),
  },
  async ({ query, count = 10 }) => {
    const vqd = await getDDGToken(query);
    const url = `https://duckduckgo.com/i.js?l=us-en&o=json&q=${encodeURIComponent(query)}&vqd=${vqd}&f=,,,&p=1`;
    const res = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0', 'Referer': 'https://duckduckgo.com/' } });
    const data = await res.json();
    const results = (data.results ?? []).slice(0, Math.min(count, 20));

    const lines = results.map((r, i) =>
      `${i + 1}. ${r.title}\n   URL: ${r.image}\n   Size: ${r.width}×${r.height} | Source: ${r.source}`
    );

    return { content: [{ type: 'text', text: lines.join('\n\n') || 'No results found' }] };
  }
);

// ── download ─────────────────────────────────────────────────────────────
server.tool(
  'ddg_download_image',
  'Download an image from a URL to /tmp/. Returns the local file path.',
  {
    url:      z.string().describe('Image URL to download'),
    filename: z.string().optional().describe('Output filename (default: derived from URL)'),
  },
  async ({ url, filename }) => {
    mkdirSync('/tmp/ddg-images', { recursive: true });

    const rawName = url.split('/').pop().split('?')[0].replace(/[^a-zA-Z0-9._-]/g, '_');
    const name = filename ?? (rawName.length > 0 ? rawName : 'image.jpg');
    const outPath = `/tmp/ddg-images/${name}`;

    const res = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' } });
    if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);

    await pipeline(res.body, createWriteStream(outPath));

    return { content: [{ type: 'text', text: `Downloaded to: ${outPath}` }] };
  }
);

const transport = new StdioServerTransport();
await server.connect(transport);
