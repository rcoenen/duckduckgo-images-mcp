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

const sleep = ms => new Promise(r => setTimeout(r, ms));

async function fetchWithRetry(url, opts, retries = 4) {
  const delays = [2000, 5000, 10000, 20000];
  for (let i = 0; i <= retries; i++) {
    const res = await fetch(url, opts);
    if (res.status !== 429 && res.status !== 403) return res;
    if (i === retries) throw new Error(`DuckDuckGo rate limit — try again in a minute (HTTP ${res.status})`);
    await sleep(delays[i]);
  }
}

async function getDDGToken(query) {
  const res = await fetchWithRetry(
    `https://duckduckgo.com/?q=${encodeURIComponent(query)}&iax=images&ia=images`,
    { headers: { 'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36' } }
  );
  const html = await res.text();
  const match = html.match(/vqd=(['"])([\d-]+)\1/);
  if (!match) throw new Error('Could not get DuckDuckGo vqd token');
  return match[2];
}

// ── search ───────────────────────────────────────────────────────────────
server.tool(
  'ddg_search_images',
  'Search DuckDuckGo for images. Returns a list of image URLs with titles and dimensions.',
  {
    query:  z.string().describe('Search query'),
    count:  z.number().optional().describe('Number of results to return (default: 10, max: 20)'),
  },
  async ({ query, count = 10 }) => {
    const vqd = await getDDGToken(query);
    await sleep(1500); // small pause between token fetch and image request
    const url = `https://duckduckgo.com/i.js?l=us-en&o=json&q=${encodeURIComponent(query)}&vqd=${vqd}&f=,,,&p=1`;
    const res = await fetchWithRetry(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36',
        'Referer': 'https://duckduckgo.com/',
        'Accept': 'application/json',
      }
    });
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

    const ct = res.headers.get('content-type') ?? '';
    if (ct && !ct.startsWith('image/') && !ct.startsWith('application/octet-stream'))
      throw new Error(`URL returned ${ct}, not an image — try a different URL`);

    // Read first chunk to detect HTML disguised as an image
    const reader = res.body.getReader();
    const { value: firstChunk } = await reader.read();
    if (!firstChunk || firstChunk.length === 0) throw new Error('Empty response from URL');
    const prefix = Buffer.from(firstChunk).toString('utf8', 0, 64);
    if (/^\s*<(!DOCTYPE|html)/i.test(prefix))
      throw new Error('URL returned an HTML page, not an image — try a different URL');

    // Stream the rest to disk (prepend the already-read first chunk)
    await pipeline(
      (async function* () {
        yield firstChunk;
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          yield value;
        }
      })(),
      createWriteStream(outPath)
    );

    return { content: [{ type: 'text', text: `Downloaded to: ${outPath}` }] };
  }
);

const transport = new StdioServerTransport();
await server.connect(transport);
