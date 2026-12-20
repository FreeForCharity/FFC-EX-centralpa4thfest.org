#!/usr/bin/env python3
"""Keep old Squarespace addresses working on the static copy.

GitHub Pages has no server redirects, so each old address becomes a small page
with a meta refresh and a canonical link (issue #56). Targets are written as
relative links, so a redirect works both at the GitHub Pages project path
(freeforcharity.github.io/FFC-EX-centralpa4thfest.org/) and at the domain root.

It also renames the gallery from /-gallery to /photos (#54) and points every
page's links at the new addresses, so visitors do not bounce through a
redirect.

Run from the repository root, then run add_head_meta.py:

    python3 tools/squarespace-capture/site_redirects.py public
    python3 tools/squarespace-capture/add_head_meta.py public

Running it again changes nothing.
"""

import html
import pathlib
import re
import shutil
import sys

# old address -> new address ('' is the home page)
REDIRECTS = {
    'home': '',
    'visitors': '',
    'cart': '',
    'events': 'firecracker-4k',
    'volunteer-2': 'volunteer-opportunities',
    'about-2': 'board-committees',
    'new-dropdown': 'sponsorship',
    '2026-sponsorship-packages': 'sponsorship',
    '2027-sponsorship-packages': 'sponsorship',
    'privacy-policy-2024': 'privacy-policy',
    '-gallery': 'photos',
}

# Links on the copied pages that should skip the redirect.
LINK_REWRITES = {
    '-gallery': 'photos',
    '2026-sponsorship-packages': 'sponsorship',
    'privacy-policy-2024': 'privacy-policy',
    'home': '',
}

STUB_MARKER = '<!-- ffc-redirect -->'


def stub(target: str) -> str:
    # The stub lives one folder deep (public/<old>/index.html).
    url = html.escape('../' + (target + '/' if target else ''), quote=True)
    return (
        '<!doctype html><html lang="en"><head><meta charset="utf-8">\n'
        f'{STUB_MARKER}\n'
        '<title>Redirecting</title>\n'
        '<meta name="robots" content="noindex">\n'
        f'<meta http-equiv="refresh" content="0; url={url}">\n'
        f'<link rel="canonical" href="{url}">\n'
        f'</head><body><p><a href="{url}">Continue to the page</a></p></body></html>\n'
    )


def rename_gallery(base: pathlib.Path) -> None:
    old, new = base / '-gallery', base / 'photos'
    if new.exists() or not (old / 'index.html').exists():
        return
    text = (old / 'index.html').read_text(encoding='utf-8')
    if STUB_MARKER in text:
        return
    new.mkdir()
    shutil.move(str(old / 'index.html'), str(new / 'index.html'))
    page = new / 'index.html'
    text = page.read_text(encoding='utf-8')
    text = text.replace('<title>Gallery 3 — Central PA 4th Fest</title>', '<title>Photos — Central PA 4th Fest</title>')
    text = re.sub(r'(content=")Gallery 3( — Central PA 4th Fest")', r'\1Photos\2', text)
    text = text.replace('/-gallery"', '/photos"')
    page.write_text(text, encoding='utf-8', newline='')


def rewrite_links(base: pathlib.Path) -> int:
    changed = 0
    for page in base.rglob('*.html'):
        text = page.read_text(encoding='utf-8')
        if STUB_MARKER in text:
            continue
        new = text
        for old, target in LINK_REWRITES.items():
            # href="./old" or href="../old", with or without a trailing slash
            pattern = re.compile(r'href="((?:\.\./)+|\./)' + re.escape(old) + r'/?"')
            new = pattern.sub(lambda m: f'href="{m.group(1)}{target + "/" if target else ""}"', new)
        if new != text:
            page.write_text(new, encoding='utf-8', newline='')
            changed += 1
    return changed


def main(root: str) -> int:
    base = pathlib.Path(root)
    rename_gallery(base)
    for old, target in REDIRECTS.items():
        folder = base / old
        folder.mkdir(exist_ok=True)
        page = folder / 'index.html'
        if page.exists() and STUB_MARKER in page.read_text(encoding='utf-8'):
            continue
        page.write_text(stub(target), encoding='utf-8', newline='')
    print(f'{len(REDIRECTS)} redirect page(s); links updated on {rewrite_links(base)} page(s)')
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1] if len(sys.argv) > 1 else 'public'))
