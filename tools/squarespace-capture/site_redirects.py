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
    'volunteer-2': 'volunteer-opportunities',
    'about-2': 'board-committees',
    'new-dropdown': 'sponsorship',
    '2026-sponsorship-packages': 'sponsorship',
    '2027-sponsorship-packages': 'sponsorship',
    'privacy-policy-2024': 'privacy-policy',
    '-gallery': 'photos',
    # Old Squarespace pages that 404 today but still got traffic in 2024-26
    # (Squarespace Analytics in the Dec 19 2026 backup, issue #129).
    'events-schedule': 'events',
    'maps': '',
    'dayof': '',
    'faq': '',
    'faqs': '',
    'about-4': 'fireworks',
    'costs-by-the-minute': 'fireworks',
    'vendors': 'celebrations',
    '2024-gallery': 'photos',
    'firecracker-car-show-1': 'firecracker-car-show',
    'car-show-registration': 'firecracker-car-show',
    '2024-sponsorship-packages': 'sponsorship',
    '2025-sponsorship-packages': 'sponsorship',
    'store': 'sponsorship',
    'contact-us': 'contact',
    'volunteer': 'volunteer-opportunities',
}

# 2024 event-schedule entries, each sent to the page about that part of the day.
_SCHEDULE = {
    'fireworks': 'fireworks',
    'medlar-field-opens': 'fireworks',
    'porter-jordan-lots-open': 'fireworks',
    'community-baseball-game': 'fireworks',
    'parade-start': 'parade',
    'car-show': 'firecracker-car-show',
    'car-show-registration': 'firecracker-car-show',
    'car-show-winner-announcements': 'firecracker-car-show',
    '5th-inning-winning-car-cruise': 'firecracker-car-show',
    '4k-registration': 'firecracker-4k',
    '4k-race': 'firecracker-4k',
    'vendors-open': 'celebrations',
    'zip-line': 'celebrations',
    'kids-kingdom-opens': 'celebrations',
    'honey-pump': 'celebrations',
    'caryn-dixon': 'celebrations',
    'free-hot-dogs': 'celebrations',
    'derby-bout': 'celebrations',
    'birthday-cake': 'celebrations',
    'lumberjack-demo': 'celebrations',
    'lumberjack-demo-1': 'celebrations',
    'bmx-show': 'celebrations',
    'bmx-show-1': 'celebrations',
    'band': 'celebrations',
    'ady-martinez': 'celebrations',
}
REDIRECTS.update({f'events-schedule/{k}': v for k, v in _SCHEDULE.items()})

# 2024 Squarespace store (sponsorship products and car show tickets).
_STORE = {
    'car-show': 'firecracker-car-show',
    'p/first-annual-firecracker-car-show': 'firecracker-car-show',
    '4th-fest-sponsorship': 'sponsorship',
    'firecracker-4k-sponsorship': 'sponsorship',
    'community-celebrations-sponsor': 'sponsorship',
    'p/star-o-fthe-show': 'sponsorship',
    'p/community-1000-sponsor': 'sponsorship',
    'p/community-1000-sponsor-7khx8': 'sponsorship',
    'p/youre-a-grand-old-flag-corporate-package': 'sponsorship',
    'p/america-the-beautiful': 'sponsorship',
    'p/stars-stripes-forever': 'sponsorship',
    'p/firecracker-4k-500-sponsor': 'sponsorship',
    'p/firecracker-4k-1000-sponsor': 'sponsorship',
    'p/firecracker-4k-2500-sponsor': 'sponsorship',
    'p/firecracker-4k-2500-sponsor-p5gdc': 'sponsorship',
}
REDIRECTS.update({f'store/{k}': v for k, v in _STORE.items()})

# Short addresses that go to another website. /survey was handed out with the
# November 2026 press release; /donate is easy to say and to print (#222).
EXTERNAL = {
    'donate': 'https://www.zeffy.com/en-US/donation-form/donate-to-make-4th-fest-happen',
    'survey': 'https://docs.google.com/forms/d/e/1FAIpQLScgyBcViZz4Uzy4jtKxU5vD_zkFKaOnjy1gcYHgQQdZR-p3sw/viewform',
}
REDIRECTS.update(EXTERNAL)

# Links on the copied pages that should skip the redirect.
LINK_REWRITES = {
    '-gallery': 'photos',
    '2026-sponsorship-packages': 'sponsorship',
    'privacy-policy-2024': 'privacy-policy',
    'home': '',
}

# Campaign tags on old flyers and QR codes travel along.
KEEP_QUERY = '<script>location.replace("{url}" + location.search + location.hash)</script>\n'

STUB_MARKER = '<!-- ffc-redirect -->'


def stub(target: str, depth: int = 1) -> str:
    # The stub lives `depth` folders deep (public/<old>/index.html).
    path = target if target.startswith('https://') else '../' * depth + (target + '/' if target else '')
    url = html.escape(path, quote=True)
    return (
        '<!doctype html><html lang="en"><head><meta charset="utf-8">\n'
        f'{STUB_MARKER}\n'
        '<title>Redirecting</title>\n'
        '<meta name="robots" content="noindex">\n'
        f'<meta http-equiv="refresh" content="0; url={url}">\n'
        f'<link rel="canonical" href="{url}">\n'
        + ('' if target.startswith('https://') else KEEP_QUERY.format(url=url))
        + f'</head><body><p><a href="{url}">Continue to the page</a></p></body></html>\n'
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
        folder.mkdir(parents=True, exist_ok=True)
        page = folder / 'index.html'
        depth = old.count('/') + 1
        if page.exists():
            text = page.read_text(encoding='utf-8')
            if STUB_MARKER not in text:
                raise SystemExit(f'{page} is a real page, not a redirect')
            if stub(target, depth).split(STUB_MARKER)[1] in text:
                continue
        page.write_text(stub(target, depth), encoding='utf-8', newline='')
    print(f'{len(REDIRECTS)} redirect page(s); links updated on {rewrite_links(base)} page(s)')
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1] if len(sys.argv) > 1 else 'public'))
