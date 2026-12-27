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

**`SITE_URL` at the top of `build.py`** feeds canonical URLs, `hreflang`,
Open Graph tags and the sitemap. It is set to the GitHub Pages address —
change it (or pass the `SITE_URL` env var) if the site ever moves.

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
- semantic sections, one `h1`, descriptive link text, lazy-loaded video
- the only scripts are the theme toggle, a scroll reveal, the 3D wire
  model and Umami (cookie-free page analytics) — no other dependencies,
  no cookies
- `sitemap.xml`, `robots.txt`

## A/B — current vs previous design

| variant | design | where |
|---|---|---|
| **B — current** | editorial Split Studio: masthead, spec sheet, Literata | `/b/` (copy of `/`) |
| **A — previous** | photo hero, feature cards, system sans | `/a/` |

- Both are served from the same site at the same path in every language:
  `/a/` and `/b/`, `/a/ru/` and `/b/ru/`, … — open the two URLs side by side
  to compare the designs.
- Variant A is the previous design: `ab/design-a/template.html` (taken from the
  `design-a` tag) rendered with the same `content/*.json` as the live page, so
  both variants always carry the same copy and only the skin differs. Variant B
  is the freshly built site copied aside. Both are marked `noindex`, so the
  test never competes with the live pages in search results; `/` and
  `/<lang>/` stay canonical and indexed.
- Git tags **`design-a`** (commit `265df11`) and **`design-b`** (`881d4ac`) pin
  each design: `git show design-a:assets/style.css` to inspect either, or
  `git checkout design-a` to run it locally.
- To run the test, split traffic between `/a/` and `/b/` (ad set, link, or
  redirect) and compare clicks on the Boosty CTA.
- `build.py` renders `ab/design-a/template.html` into `dist/a/` (old design's
  assets plus the wire-model/animation assets it now needs) and copies the
  built site into `dist/b/` on every build.

## Design

Editorial / newsprint system, built with the Hallmark rules:

- **Macrostructure** — Split Studio: every claim is paired with its proof, and
  the pairing alternates sides down the page.
- **Nav** — newspaper masthead (issue line · wordmark · CTA, double rule).
- **Colour** — brand-locked OKLCH tokens: navy ink, teak accent (< 5 % of any
  viewport), tinted off-white paper. No pure black/white, no gradients.
- **Type** — **Literata** display (self-hosted in `assets/fonts/`, Latin +
  Cyrillic subsets, 134 KB) over the system sans for body.
- **Wordmark** — drawn from the brand book (`app.notion.com` → brand book →
  logo): uniform-weight line art, flat vector, monochrome-safe — skiff in
  side view with a single balanced lug sail, sail · mast · hull only, no
  rigging clutter. Layout B: mark left, `Siam Sail` right, the acronym
  *Simple · Ingenious · Agile · Modern* underneath (dropped on phones).
- **Sections** — spec-sheet rows instead of feature cards, `01–05` margin
  numerals for section heads, hairline rules, a navy buy band.
- **Motion** — one staggered fade-up on scroll, disabled under
  `prefers-reduced-motion`; content stays visible without JavaScript.
- Contrast is checked in both themes (body text ≥ 6.8:1), hit targets ≥ 44 px
  on phones, no horizontal scroll down to 320 px.

## 3D wire model

Section `01` shows the hull as a wireframe on a **transparent canvas**: no
backdrop, fog, ground or grid — the page's own background (paper or tint,
light or dark) shows straight through, and the line colour flips with the
theme.

- `assets/wire.js` — dependency-free canvas renderer: perspective camera,
  far-to-near paint order, drag to rotate, re-fits the frame on resize and
  on every rotation so the hull never clips.
- `assets/boat-wire.json` — one closed outer contour per flat panel (4
  panels, ~660 points, 14 KB): no holes, no second skin, no thickness lines.
- `assets/wire-light.svg` / `assets/wire-dark.svg` — the **static fallback
  picture**, transparent, one per theme, same camera and framing. CSS shows
  it first and `wire.js` swaps in the canvas only after its first frame, so
  no JavaScript, no canvas or unreachable geometry still leaves the hull on
  the page — never an empty frame.
- `python3 make_wire.py` regenerates all three files from the CAD body cache
  through `../scripts/kit_service_web.py` (read-only), with the same
  invisible distortion the CNC kit viewer serves, and asserts that no
  internal identifier reaches the shipped files.

## Light / dark theme

Dark palette follows `prefers-color-scheme` by default; the sun button in the
header switches explicitly and remembers the choice in `localStorage`
(no flash: an inline head script applies the stored theme before first paint).
Palette lives in the CSS custom properties at the top of `assets/style.css`.

## The OG / share image

`assets/og.html` is the 1200×630 source; `assets/og.png` is its screenshot:

```bash
google-chrome --headless=new --disable-gpu --hide-scrollbars \
  --force-device-scale-factor=1 --window-size=1200,630 \
  --screenshot=assets/og.png "file://$PWD/assets/og.html"
python3 build.py        # re-copy into dist/
```

## Deploy — GitHub Pages

`.github/workflows/pages.yml` builds and publishes on every push to `main`:

1. Create a GitHub repo for **this folder** (`siam-sail/`) and push it:
   ```bash
   cd siam-sail
   git remote add origin git@github.com:<you>/<repo>.git
   git push -u origin main        # pushing needs your own go-ahead
   ```
2. Repo **Settings → Pages → Source: GitHub Actions**.
3. `SITE_URL` in `build.py` must match the address the site is served from —
   it is set to `https://antonvtr.github.io/siam-sail` (canonical, `hreflang`,
   Open Graph and the sitemap all read it). It can also be passed as an env
   var instead of editing the file.

The page then lives at that URL with the language switcher in the header
(`EN ES FR JA RU TH ZH`), one directory per language.

Any other static host works too: publish the **contents of `dist/`**
(GitHub Pages, Netlify, Cloudflare Pages) — no server-side code, no cookies,
no analytics unless you add them.

## Layout

```
build.py        generator (SITE_URL and outbound URLs live here)
make_wire.py    regenerates boat-wire.json + the wire SVG fallbacks from the CAD cache
template.html   one page template, all sections
content/        translation dictionaries, one JSON per language
assets/         style.css, wire.js + boat-wire.json + wire-*.svg, favicon.svg, og.*
dist/           generated site (committed, ready to publish)
```
