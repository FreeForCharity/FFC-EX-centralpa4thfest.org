#!/usr/bin/env python3
"""Fixes from the review rounds held after the site went live (Dec 30, 2026).

Run from the repository root, after every other script here:

    python3 tools/squarespace-capture/live_review.py public

Idempotent. Pillow is needed only when a gallery picture has no smaller copy yet.
"""

import pathlib
import re
import sys

ZEFFY_SCRIPT = (
    '<script src="https://zeffy-scripts.s3.ca-central-1.amazonaws.com/embed-form-script.min.js"></script>'
)
ZEFFY_SCRIPT_HOST = ' https://zeffy-scripts.s3.ca-central-1.amazonaws.com'
ZEFFY_LINK = re.compile(r' zeffy-form-link="[^"]*"')
DONATE_ATTRS = ' data-zeffy-popup="Donate" data-zeffy-note="Give once, monthly or yearly."'
HELPER = re.compile(r'<script src="([./]*)_site-assets/ffc/zeffy-donate\.js"></script>')
POPUP = '_site-assets/ffc/zeffy-popup.js"'

# Shown at most 546 px wide, so 1000 px is sharp enough for any screen.
GALLERY_WIDTH = 1000
GALLERY_IMG = re.compile(r'<img\b[^>]*elementtiming="nbf-gallery-reel-item"[^>]*>')

REPLACEMENTS = {
    'firecracker-car-show': [
        ('2000’s and up', '2000s and up'),
        ('1980’s-1990’s', '1980s-1990s'),
        ('1960’s-1970’s', '1960s-1970s'),
        ('1940’s - 1950’s', '1940s-1950s'),
        ('1930’s and older', '1930s and older'),
    ],
    'proud-american-fund': [('State College, PA. 16804', 'State College, PA 16804')],
    'photos': [
        ('alt="2024 Fireworks"', 'alt="Two large red and white fireworks bursting in the night sky"'),
        ('alt="2024 Events"', 'alt="A State College police officer helping children make buttons at a table"'),
        ('alt="2024 Firecracker 4K"', 'alt="Volunteers in 4K shirts behind the race day registration tables"'),
    ],
    'board-committees': [('Board, Member At Large', 'Board Member, At Large')],
    'volunteer-opportunities': [
        ('<u>Available volunteer opportunities</u>', 'Available volunteer opportunities')
    ],
}


def donate_popup(text):
    """Donate opens in our own window, which has a Close button (issue 195)."""
    text = ZEFFY_LINK.sub(DONATE_ATTRS, text)
    text = text.replace(ZEFFY_SCRIPT + '\n', '').replace(ZEFFY_SCRIPT_HOST, '')
    if POPUP in text:
        return HELPER.sub('', text)
    return HELPER.sub(r'<script src="\1_site-assets/ffc/zeffy-popup.js" defer></script>', text)


def small_gallery(text, page):
    """Point the gallery at 1000 px copies of its pictures (issue 200)."""

    def fix(match):
        tag = match.group(0)
        src = re.search(r' src="([^"]+)\.(webp|jpg|jpeg|png)"', tag)
        if not src or src.group(1).endswith('-w1000'):
            return tag
        original = (page.parent / f'{src.group(1)}.{src.group(2)}').resolve()
        small = original.with_name(f'{original.stem}-w1000.webp')
        if not small.exists():
            from PIL import Image

            with Image.open(original) as picture:
                if picture.width <= GALLERY_WIDTH:
                    return tag
                height = round(picture.height * GALLERY_WIDTH / picture.width)
                picture.convert('RGB').resize((GALLERY_WIDTH, height), Image.LANCZOS).save(
                    small, quality=76, method=6
                )
        return tag.replace(src.group(0), f' src="{src.group(1)}-w1000.webp"')

    return GALLERY_IMG.sub(fix, text)


def main(root):
    base = pathlib.Path(root)
    for page in sorted(base.rglob('*.html')):
        text = page.read_text(encoding='utf-8')
        name = page.parent.relative_to(base).as_posix()
        new = donate_popup(text)
        for old, fixed in REPLACEMENTS.get(name, []):
            new = new.replace(old, fixed)
        if name == 'photos':
            new = small_gallery(new, page)
        if new != text:
            page.write_text(new, encoding='utf-8', newline='')
            print(f'updated {page}')


if __name__ == '__main__':
    main(sys.argv[1] if len(sys.argv) > 1 else 'public')
