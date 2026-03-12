---
name: image-search
description: >
  Search for images on DuckDuckGo and download them to /tmp/. Use when the user
  asks to find, search, or download images, photos, or pictures.
metadata:
  version: "0.1.0"
---

# Image Search

Search DuckDuckGo for images and download them locally.

## Workflow

1. **Search** — use `ddg_search_images` to find images matching the query
2. **Pick** — show the user the results (title, URL, dimensions) and let them pick, or pick the best match automatically
3. **Download** — use `ddg_download_image` to save the chosen image to `/tmp/ddg-images/`
4. **Confirm** — tell the user the local path so they can use it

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
