#!/usr/bin/env python3
"""Footer and social link fixes on the copied pages (#55, #24).

- Footer Volunteer goes to Volunteer Opportunities, like the menu.
- Footer Firecracker 4K goes to the on-site page, like the menu (the page has
  the RunSignup button).
- The Candid link reads "view on Candid" instead of the raw page title.
- Twitter becomes X: links go to x.com/4thfest and the bird icon becomes the X
  logo, in the inline icon sprite and in universal/svg/social-accounts.svg.
- Both copyright lines show the current year (menu.js updates [data-ffc-year]).

Run from the repository root:

    python3 tools/squarespace-capture/footer_fixes.py public

Running it again changes nothing.
"""

import pathlib
import re
import sys

# X logo (Simple Icons, CC0), 24-unit box, placed in the 64-unit icon box.
X_OUTER = [(18.901, 1.153), (22.581, 1.153), (14.541, 10.343), (24, 22.846), (16.594, 22.846),
           (10.794, 15.262), (4.156, 22.846), (0.474, 22.846), (9.074, 13.016), (0, 1.154),
           (7.594, 1.154), (12.837, 8.086)]
X_INNER = [(17.61, 20.644), (19.649, 20.644), (6.486, 3.24), (4.298, 3.24)]


def poly(points, scale=1.083, offset=19.0):
    pts = [f'{offset + x * scale:.2f},{offset + y * scale:.2f}' for x, y in points]
    return 'M' + 'L'.join(pts) + 'Z'


X_PATH = poly(X_OUTER) + poly(X_INNER)
ICON = (
    '<symbol id="twitter-unauth-icon" viewBox="0 0 64 64"><g class="svg-icon">'
    f'<path fill-rule="evenodd" d="{X_PATH}"/></g></symbol>'
)
MASK = (
    '<symbol id="twitter-unauth-mask" viewBox="0 0 64 64"><g class="svg-mask">'
    f'<path fill-rule="evenodd" d="M0,0H64V64H0Z{X_PATH}"/></g></symbol>'
)
SYMBOL_RE = {
    'icon': re.compile(r'<symbol id="twitter-unauth-icon".*?</symbol>', re.S),
    'mask': re.compile(r'<symbol id="twitter-unauth-mask".*?</symbol>', re.S),
}


def fix_symbols(text):
    text = SYMBOL_RE['icon'].sub(lambda m: ICON, text)
    return SYMBOL_RE['mask'].sub(lambda m: MASK, text)


def fix_page(text):
    footer_start = text.find('<footer class="sections"')
    if footer_start != -1:
        footer_end = text.find('</footer>', footer_start)
        foot = text[footer_start:footer_end]
        foot = re.sub(r'href="((?:\.\./)+|\./)volunteer-sign-up"(><strong>Volunteer</strong>)',
                      r'href="\1volunteer-opportunities/"\2', foot)
        foot = re.sub(r'target="_blank" href="https://runsignup\.com/Race/PA/UniversityPark/Firecracker4K4thFest"'
                      r'(><strong>Firecracker 4K</strong>)',
                      'href="{p}firecracker-4k/"\\1', foot)
        foot = re.sub(r'(<a href="https://app\.candid\.org/[^"]*")>Central Pennsylvania July 4th Inc \| EIN 25-1875596 \| Candid \| Candid</a>',
                      r'\1 target="_blank" rel="noopener">view on Candid</a>', foot)
        foot = foot.replace('© 2026 All Rights', '© <span data-ffc-year>2026</span> All Rights')
        text = text[:footer_start] + foot + text[footer_end:]
    text = text.replace('https://twitter.com/4thfest', 'https://x.com/4thfest')
    text = text.replace('aria-label="Twitter"', 'aria-label="X"')
    text = text.replace('&copy; 2026 | Supported by', '&copy; <span data-ffc-year>2026</span> | Supported by')
    return fix_symbols(text)


def main(root):
    base = pathlib.Path(root)
    changed = 0
    for page in sorted(base.rglob('*.html')):
        text = page.read_text(encoding='utf-8')
        depth = len(page.relative_to(base).parts) - 1
        prefix = '../' * depth if depth else './'
        new = fix_page(text).replace('href="{p}', 'href="' + prefix)
        if new != text:
            page.write_text(new, encoding='utf-8', newline='')
            changed += 1
    sprite = base / 'universal' / 'svg' / 'social-accounts.svg'
    s = sprite.read_text(encoding='utf-8')
    if fix_symbols(s) != s:
        sprite.write_text(fix_symbols(s), encoding='utf-8', newline='')
        changed += 1
    print(f'updated {changed} file(s)')
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1] if len(sys.argv) > 1 else 'public'))
