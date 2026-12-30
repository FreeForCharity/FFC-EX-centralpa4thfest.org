#!/usr/bin/env python3
"""SEO fixes from review round 4.

- A meta description (plus og:description and twitter:description) for each
  copied page that had none, written from the page's own text.
- Canonical and og:url end in "/", the address GitHub Pages actually serves
  (it redirects /photos to /photos/).
- Pages whose title is styled as an h2 get one visually hidden h1 with the
  page name, so every page has exactly one top-level heading.

Idempotent. Run from the repo root.
"""
import html
import pathlib
import re

PUBLIC = pathlib.Path("public")

DESCRIPTIONS = {
    "photos": "Photos of Central PA 4th Fest: the Firecracker 4K, the parade, celebrations and the fireworks over State College, by the State College Photo Club and local photographers.",
    "board-committees": "Meet the all-volunteer board of directors and committee members who run Central PA 4th Fest, State College's Independence Day celebration.",
    "celebrations": "Celebrations and entertainment at Central PA 4th Fest on July 4, 2027: the free hot dog giveaway, the giant cake, music and family fun before the fireworks.",
    "contact": "Contact Central PA 4th Fest about the July 4 celebration, sponsorship, volunteering or the fireworks. Email info@centralpa4thfest.org.",
    "firecracker-4k": "The Firecracker 4K run/walk on July 4, 2027 through Penn State's University Park campus, starting and finishing by Beaver Stadium. Register on RunSignup.",
    "firecracker-car-show": "The Central PA 4th Fest cruise-in car show for 2027: registration, FAQs and how your entry supports the fireworks.",
    "proud-american-fund": "The Proud American Fund, created by Restek founder Paul H. Silvis, endows patriotic observances such as Central PA 4th Fest. Learn how to give.",
    "volunteer-opportunities": "Volunteer with Central PA 4th Fest: help at Medlar Field and around State College on July 4 and support one of Central Pennsylvania's favorite traditions.",
    "volunteer-sign-up": "Sign up to volunteer at Central PA 4th Fest on July 4. Tell us how you would like to help and we will be in touch.",
}

H1 = {
    "board-committees": "Board of Directors and Committee Members",
    "celebrations": "Celebrations and Entertainment",
    "firecracker-4k": "Firecracker 4K",
    "firecracker-car-show": "Cruise-in Car Show",
    "volunteer-opportunities": "Volunteer Opportunities",
}


def add_description(page_html: str, text: str) -> str:
    if re.search(r'<meta\s+name="description"\s+content="[^"]+"', page_html):
        return page_html
    page_html = re.sub(r'<meta\s+name="description"\s+content=""\s*/?>\s*', "", page_html)
    t = html.escape(text, quote=True)
    tags = (
        f'<meta name="description" content="{t}">'
        f'<meta property="og:description" content="{t}">'
        f'<meta name="twitter:description" content="{t}">'
    )
    page_html = re.sub(r'<meta\s+(?:property|name)="(?:og|twitter):description"[^>]*>\s*', "", page_html)
    return re.sub(r"</title>", lambda m: m.group(0) + tags, page_html, count=1)


def slash_canonicals(page_html: str) -> str:
    page_html = re.sub(
        r'((?:rel="canonical" href|property="og:url" content)="https://(?:www\.)?centralpa4thfest\.org)"',
        r'\1/"',
        page_html,
    )
    return re.sub(
        r'((?:rel="canonical" href|property="og:url" content)="https://(?:www\.)?centralpa4thfest\.org/[^"?#]*[^/"?#])"',
        r'\1/"',
        page_html,
    )


def add_h1(page_html: str, name: str) -> str:
    if "ffc-page-h1" in page_html or re.search(r"<h1[\s>]", page_html):
        return page_html
    tag = f'<h1 class="ffc-sr-only ffc-page-h1">{html.escape(name)}</h1>'
    return re.sub(r"<article\b[^>]*>", lambda m: m.group(0) + tag, page_html, count=1)


def main():
    changed = 0
    for page in sorted(PUBLIC.rglob("index.html")):
        s = page.read_text(encoding="utf-8")
        if "<!-- ffc-redirect -->" in s or page.parts[1].startswith("_"):
            continue
        slug = page.parent.relative_to(PUBLIC).as_posix()
        new = slash_canonicals(s)
        if slug in DESCRIPTIONS:
            new = add_description(new, DESCRIPTIONS[slug])
        if slug in H1:
            new = add_h1(new, H1[slug])
        if new != s:
            page.write_text(new, encoding="utf-8")
            changed += 1
    print(f"seo fixes: {changed} page(s) changed")


if __name__ == "__main__":
    main()
