#!/usr/bin/env python3
"""Static multi-language landing page for the SIAM Skiff plan package.

Standard library only:  python3 build.py  ->  dist/
"""
import html
import json
import os
import shutil
from datetime import date
from pathlib import Path
from string import Template

# SET THIS to the real public domain before publishing (canonical/OG/sitemap).
# Override without editing:  SITE_URL=https://you.github.io/siam-sail python3 build.py
SITE_URL = os.environ.get("SITE_URL", "https://antonvtr.github.io/siam-sail").rstrip("/")

BOOSTY = "https://boosty.to/siam_sail"
# the plan package itself — buy buttons and the Offer schema point here
PLAN_URL = "https://boosty.to/siam_sail/posts/010b4f04-285c-4fe5-8430-5e6d281a154d"
YOUTUBE = "https://www.youtube.com/@AntonVTR"
VIDEO = "https://www.youtube.com/watch?v=CDJL7FmJNDE"
VIDEO_EMBED = "https://www.youtube-nocookie.com/embed/CDJL7FmJNDE"
PLAYLIST = "https://www.youtube.com/playlist?list=PLKAQDOfJk0VubXp2ZEDzwft_SSBFXmk9C"

BASE = Path(__file__).parent
OUT = BASE / "dist"
X_DEFAULT = "en"

# served at /llms.txt — a plain-language index for AI readers (llmstxt.org)
LLMS_TXT = f"""# SIAM Skiff — DIY boat plans with full-size cut files

> The SIAM Skiff is a self-build sailing skiff: 4400 mm long, 1354 mm beam,
> under 80 kg ready to sail, cut from flat sheets. The plan package is a
> one-time USD 75 purchase of full-size DXF cut files for every part.

## Key facts

- Cut files: one DXF per part at 1:1 scale, millimetres; inch files and custom nests on request; joints fit 4-30 mm stock
- Material: 25 mm XPS foam panels with a glass + epoxy laminate; build time 1-2 weeks
- Capacity: 1-3 people, 160 kg payload adds about 80 mm of draft
- Payment and delivery run on Boosty; support: siamskiff.support@gmail.com

## Pages

- [Buy the plan package (USD 75)]({PLAN_URL})
- [Frequently asked questions]({SITE_URL}/#faq)
- [Watch the film](https://www.youtube.com/watch?v=CDJL7FmJNDE)
- [Assembly and sailing playlist](https://www.youtube.com/playlist?list=PLKAQDOfJk0VubXp2ZEDzwft_SSBFXmk9C)
"""


def load_content():
    files = sorted((BASE / "content").glob("*.json"))
    content = {f.stem: json.loads(f.read_text(encoding="utf-8")) for f in files}
    assert X_DEFAULT in content, f"missing {X_DEFAULT}.json"
    return content


def head_extra(lang, content):
    rows = [f'<link rel="alternate" hreflang="{X_DEFAULT}" href="{SITE_URL}/">']
    for code in content:
        if code == X_DEFAULT:
            continue
        rows.append(
            f'<link rel="alternate" hreflang="{code}" href="{SITE_URL}/{code}/">'
        )
    rows.append(f'<link rel="alternate" hreflang="x-default" href="{SITE_URL}/">')
    return "\n".join(rows)


def lang_links(lang, content):
    out = []
    for code, data in content.items():
        prefix = "" if lang == X_DEFAULT else "../"
        if code == lang:
            href = "./"
        elif code == X_DEFAULT:
            href = prefix or "./"
        else:
            href = prefix + code + "/"
        current = ' aria-current="true"' if code == lang else ""
        out.append(
            f'<a href="{href}" hreflang="{code}" lang="{code}"{current}>'
            f"{code.upper()}</a>"
        )
    return "\n    ".join(out)


def jsonld(lang, content):
    # per-language strings: /ru/ must not serve English Product/FAQ markup
    page = content.get(lang, content[X_DEFAULT])
    graph = [
        {
            "@type": "WebSite",
            "@id": f"{SITE_URL}/#website",
            "url": f"{SITE_URL}/",
            "name": "Siam Sail",
            "inLanguage": list(content),
        },
        {
            "@type": "Product",
            "name": "SIAM Skiff — DIY boat plans",
            "description": page["description"],
            "category": "Boat building plans",
            "url": f"{SITE_URL}/",
            "image": f"{SITE_URL}/assets/og.png",
            "brand": {"@type": "Brand", "name": "Siam Sail"},
            "offers": {"@type": "Offer", "url": PLAN_URL, "price": "75",
                       "priceCurrency": "USD",
                       "availability": "https://schema.org/InStock"},
        },
        {
            "@type": "FAQPage",
            "url": f"{SITE_URL}/#faq",
            "mainEntity": [
                {
                    "@type": "Question",
                    "name": page[f"q{i}"],
                    "acceptedAnswer": {"@type": "Answer", "text": page[f"a{i}"]},
                }
                for i in range(1, 14)
            ],
        },
    ]
    return json.dumps({"@context": "https://schema.org", "@graph": graph},
                      ensure_ascii=False)


def sitemap(content):
    # every URL lists the full alternate set (engines discount partial sets)
    alternates = "".join(
        f'<xhtml:link rel="alternate" hreflang="{c}" href="{SITE_URL}/'
        f'{"" if c == X_DEFAULT else c + "/"}"/>'
        for c in [X_DEFAULT] + [c for c in content if c != X_DEFAULT]
    ) + f'<xhtml:link rel="alternate" hreflang="x-default" href="{SITE_URL}/"/>'
    today = date.today().isoformat()
    urls = [f"{SITE_URL}/"] + [f"{SITE_URL}/{c}/" for c in content if c != X_DEFAULT]
    rows = "\n".join(
        f"  <url><loc>{u}</loc><lastmod>{today}</lastmod>{alternates}</url>"
        for u in urls
    )
    return (
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" '
        'xmlns:xhtml="http://www.w3.org/1999/xhtml">\n'
        f"{rows}\n</urlset>\n"
    )


def render_page(template, lang, data, content):
    """Render one language page: content strings escaped, fragments verbatim."""
    prefix = "" if lang == X_DEFAULT else "../"
    canonical = f"{SITE_URL}/" if lang == X_DEFAULT else f"{SITE_URL}/{lang}/"
    page = {k: html.escape(str(v), quote=True) for k, v in data.items()}
    page.update(
        root=prefix,
        canonical=html.escape(canonical, quote=True),
        og_image=html.escape(f"{SITE_URL}/assets/og.png", quote=True),
        boosty=html.escape(BOOSTY, quote=True),
        plan_url=html.escape(PLAN_URL, quote=True),
        youtube=html.escape(YOUTUBE, quote=True),
        video=html.escape(VIDEO, quote=True),
        video_embed=html.escape(VIDEO_EMBED, quote=True),
        playlist_url=html.escape(PLAYLIST, quote=True),
        head_extra=head_extra(lang, content),
        lang_links=lang_links(lang, content),
        jsonld=jsonld(lang, content),
    )
    return template.substitute(**page)


def main():
    content = load_content()
    template = Template((BASE / "template.html").read_text(encoding="utf-8"))

    if OUT.exists():
        shutil.rmtree(OUT)
    OUT.mkdir()
    shutil.copytree(BASE / "assets", OUT / "assets")

    for lang, data in content.items():
        target = OUT if lang == X_DEFAULT else OUT / lang
        target.mkdir(exist_ok=True)
        (target / "index.html").write_text(
            render_page(template, lang, data, content), encoding="utf-8")

    (OUT / "sitemap.xml").write_text(sitemap(content), encoding="utf-8")
    (OUT / "robots.txt").write_text(
        f"User-agent: *\nAllow: /\n\nSitemap: {SITE_URL}/sitemap.xml\n",
        encoding="utf-8",
    )
    (OUT / "llms.txt").write_text(LLMS_TXT, encoding="utf-8")

    # /b/ = a noindex copy of this build for the visual A/B test. The
    # previous design (/a/) is retired: its build block is gone, the source
    # stays in ab/design-a/ pinned by the design-a git tag.
    shutil.copytree(
        OUT,
        OUT / "b",
        ignore=shutil.ignore_patterns("a", "b", "design-a",
                                      "sitemap.xml", "robots.txt"),
    )
    for page in sorted((OUT / "b").rglob("index.html")):
        text = page.read_text(encoding="utf-8")
        if 'name="robots"' not in text:
            page.write_text(
                text.replace("<head>",
                             '<head>\n<meta name="robots" content="noindex">',
                             1),
                encoding="utf-8",
            )
    print(f"built {len(content)} languages -> {OUT} (+ /b/ copy)")


if __name__ == "__main__":
    main()
