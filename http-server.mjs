#!/usr/bin/env node
/**
 * DuckDuckGo Images HTTP sidecar
 * Exposes DDG search + download over HTTP so subagents can use it via curl.
 *
 * GET /search?q=<query>&count=<n>   → JSON array of image results
 * GET /download?url=<url>&filename=<name>  → JSON { path: "/tmp/ddg-images/..." }
 */
import { createServer } from 'http';
import { searchImages, downloadImage } from './ddg.mjs';

const PORT = process.env.DDG_HTTP_PORT ?? 3456;

function json(res, status, data) {
  const body = JSON.stringify(data);
  res.writeHead(status, { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body) });
  res.end(body);
}

const server = createServer(async (req, res) => {
  const { pathname, searchParams } = new URL(req.url, `http://localhost:${PORT}`);

  try {
    if (pathname === '/search') {
      const q = searchParams.get('q');
      if (!q) return json(res, 400, { error: 'Missing ?q= parameter' });
      const count = Math.min(parseInt(searchParams.get('count') ?? '10', 10), 20);
      const results = await searchImages(q, count);
      return json(res, 200, results);
    }

    if (pathname === '/download') {
      const url = searchParams.get('url');
      if (!url) return json(res, 400, { error: 'Missing ?url= parameter' });
      const filename = searchParams.get('filename') ?? undefined;
      const path = await downloadImage(url, filename);
      return json(res, 200, { path });
    }

    json(res, 404, { error: 'Not found. Use /search or /download' });
  } catch (err) {
    json(res, 500, { error: err.message });
  }
});

server.listen(PORT, '127.0.0.1', () => {
  process.stderr.write(`DDG HTTP sidecar listening on http://127.0.0.1:${PORT}\n`);
});
