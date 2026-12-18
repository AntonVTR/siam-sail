# siam-sail — plans sales site

Standalone, public-ready landing page that sells the **SIAM Skiff** plan package.
Static HTML, no framework, no npm — one Python script builds it.

Payment is **Boosty**: every buy button points at
https://boosty.to/siam_sail (the plan package lives in that page's shop section).

## Build

```bash
python3 build.py        # writes dist/
```

Python 3.8+ standard library only. The build:

- renders `template.html` once per language from `content/*.json`
- writes `dist/index.html` (English, x-default) and `dist/<lang>/index.html`
- emits `dist/sitemap.xml` and `dist/robots.txt`
- copies `assets/` (style sheet, favicon, OG image) into `dist/assets/`

**Before publishing set `SITE_URL` at the top of `build.py`** — it feeds
canonical URLs, `hreflang`, Open Graph tags and the sitemap. It currently holds
a placeholder.

## Languages

| code | language |
|---|---|
| `en` | English (root, x-default) |
| `ru` | Русский |
| `th` | ไทย |
| `es` | Español |
| `fr` | Français |
| `ja` | 日本語 |
| `zh` | 中文 |

Adding one: copy `content/en.json` to `content/<code>.json`, translate the
values (keep the keys), rebuild. The language switcher, `hreflang` tags and the
sitemap pick it up automatically.

## SEO

- unique `<title>` and meta description per language, `lang` attribute set
- canonical + `hreflang` for every language and `x-default` → English
- Open Graph and Twitter card tags, `og:image` 1200×630
- JSON-LD: `WebSite`, `Product` (offers URL → Boosty), `FAQPage` matching the
  visible FAQ
- semantic sections, one `h1`, descriptive link text, lazy-loaded video,
  no render-blocking JS (the page has none)
- `sitemap.xml`, `robots.txt`

## The OG / share image

`assets/og.html` is the 1200×630 source; `assets/og.png` is its screenshot:

```bash
google-chrome --headless=new --disable-gpu --hide-scrollbars \
  --force-device-scale-factor=1 --window-size=1200,630 \
  --screenshot=assets/og.png "file://$PWD/assets/og.html"
python3 build.py        # re-copy into dist/
```

## Deploy

`dist/` is the site — push it to any static host (GitHub Pages, Netlify, Cloudflare
Pages) or serve it as-is. No server-side code, no cookies, no analytics unless
you add them.

## Layout

```
build.py        generator (SITE_URL and outbound URLs live here)
template.html   one page template, all sections
content/        translation dictionaries, one JSON per language
assets/         style.css, favicon.svg, og.html + og.png
dist/           generated site (committed, ready to publish)
```
