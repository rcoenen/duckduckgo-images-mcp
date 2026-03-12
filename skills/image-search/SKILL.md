---
name: image-search
description: >
  Search for images on DuckDuckGo and download them to /tmp/. Use when the user
  asks to find, search, or download images, photos, or pictures.
metadata:
  version: "0.2.7"
---

# Image Search

## ⚠️ Always use the MCP tools — never use Python, wget, curl, or any other method

**Only use `ddg_search_images` and `ddg_download_image`.** Do not use Python's `duckduckgo_search` package, do not use `wget`, do not use `curl`. If the MCP tools are not available, tell the user — do not fall back to other methods.

## ⚠️ Never delegate image search to a subagent (main session)

**Always call `ddg_search_images` and `ddg_download_image` yourself** — in the main session — before spawning any subagent. Pass the resulting local file paths (e.g. `/tmp/ddg-images/foo.jpg`) as parameters to any subagent that needs them.

## Using image search inside a subagent

If you are running inside a subagent and don't have the MCP tools, use the HTTP sidecar instead — it is started automatically when the plugin loads:

```bash
# Search
curl "http://127.0.0.1:3456/search?q=tacos&count=5"

# Download
curl "http://127.0.0.1:3456/download?url=https%3A%2F%2F...&filename=tacos.jpg"
```

Both return JSON. Download returns `{ "path": "/tmp/ddg-images/tacos.jpg" }`.

## Workflow

1. **Search** — call `ddg_search_images` with the query
2. **Pick** — choose the highest resolution result automatically, or show options to user
3. **Download** — call `ddg_download_image` to save to `/tmp/ddg-images/`
4. **Confirm** — report the local file path

## Tools

| Tool | Purpose |
|------|---------|
| `ddg_search_images` | Search DuckDuckGo — returns titles, URLs, dimensions |
| `ddg_download_image` | Download an image URL to `/tmp/ddg-images/` |

## Example

```
User: find me a photo of a Dutch snackbar

1. ddg_search_images({ query: "Dutch snackbar friet", count: 5 })
2. Pick best result
3. ddg_download_image({ url: "...", filename: "dutch-snackbar.jpg" })
4. "Downloaded to /tmp/ddg-images/dutch-snackbar.jpg"
```

## Notes

- Downloaded images land in `/tmp/ddg-images/` — pass this path directly to `figmatk_create_deck` image slides
- Request 5–10 results and pick the highest resolution one
- If the first search returns nothing useful, try a different query
