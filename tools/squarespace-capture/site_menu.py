#!/usr/bin/env python3
"""Replace the copied Squarespace menu with the simplified menu (#49, #50).

Every copied page carries its own copy of the menu: two desktop lists
(`<nav class="header-nav-list">`) and the phone menu
(`<nav class="header-menu-nav-list">`). This script rebuilds all three from
MENU below, in the same Squarespace markup so the captured styles still apply.

Changes from the live site:
- the empty Visitors folder is gone (#49);
- Volunteer is a plain link, Team becomes About, "Make it Happen" becomes
  Sponsor, Celebrations and Contact are added (#50).
- Events, Sponsor and About open a page of their own. The arrow beside each
  word opens its list (section_pages.py makes the Events and About pages).
- Zeffy campaigns: VIP Viewing Tickets (Events), Become a Member (Sponsor)
  and a Shop link (#124).

It also links `_site-assets/ffc/menu.js`, which opens desktop dropdowns from
the keyboard and closes menus with Escape.

Run from the repository root:

    python3 tools/squarespace-capture/site_menu.py public

Running it again gives the same result.
"""

import html
import pathlib
import re
import sys

# Zeffy campaign pages (#124). zeffy_donate.py adds the pop-up attribute to Donate.
ZEFFY = 'https://www.zeffy.com/en-US/'
DONATE = ZEFFY + 'donation-form/donate-to-make-4th-fest-happen'
VIP = ZEFFY + 'ticketing/centennial-vip-fireworks-viewing-july-4--2027'
MEMBERSHIP = ZEFFY + 'ticketing/friends-of-4th-fest-membership'
SHOP = ZEFFY + 'ticketing/4th-fest-centennial-shop'

# (title, folder id, page, [(label, path)]) for a word with a list; (title, path) for a link.
MENU = [
    (
        'Events',
        'events',
        'events/',
        [
            ('Firecracker 4K', 'firecracker-4k/'),
            ('Parade', 'parade/'),
            ('Car Show', 'firecracker-car-show/'),
            ('Celebrations', 'celebrations/'),
            ('4th Fest Fireworks', 'fireworks/'),
            ('VIP Viewing Tickets', VIP),
            ('Photos', 'photos/'),
        ],
    ),
    ('Volunteer', 'volunteer-opportunities/'),
    (
        'Sponsor',
        'sponsor',
        'sponsorship/',
        [
            ('2027 Sponsorship Packages', 'sponsorship/'),
            ('Become a Member', MEMBERSHIP),
            ('Proud American Fund', 'proud-american-fund/'),
        ],
    ),
    (
        'About',
        'about',
        'about/',
        [
            ('Board & Committee', 'board-committees/'),
            ('Contact', 'contact/'),
        ],
    ),
    ('Shop', SHOP),
    ('Donate', DONATE),
]

ARROW = (
    '<span class="header-dropdown-icon header-dropdown-flip" style="margin-{side}: 0.15em; '
    'width: 1em; height: 1em;"><svg viewBox="0 0 22 22" xmlns="http://www.w3.org/2000/svg" '
    'stroke-linecap="square" stroke-linejoin="miter" stroke-width="0.5px">'
    '<use href="#openArrowHead"></use></svg></span>'
)
MARKER = '<!-- ffc-menu -->'
MENU_JS = '_site-assets/ffc/menu.js'


def href(prefix, path):
    return path if path.startswith('http') else prefix + path


def ext_attrs(path):
    return ' target="_blank" rel="noopener"' if path.startswith('http') else ''


def desktop(prefix):
    out = [MARKER]
    for item in MENU:
        if len(item) == 4:
            title, fid, page, children = item
            out.append('<div class="header-nav-item header-nav-item--folder">')
            out.append(
                f'<a href="{href(prefix, page)}"><span class="header-nav-folder-title-text">{html.escape(title)}</span></a>'
                f'<button class="header-nav-folder-title" aria-expanded="false" aria-controls="{fid}" '
                f'aria-label="Show {html.escape(title)} pages">{ARROW.format(side="left")}</button>'
            )
            out.append(f'<div class="header-nav-folder-content" id="{fid}">')
            for label, path in children:
                out.append(
                    f'<div class="header-nav-folder-item"><a href="{href(prefix, path)}">'
                    f'<span class="header-nav-folder-item-content">{html.escape(label)}</span></a></div>'
                )
            out.append('</div></div>')
        else:
            title, path = item
            kind = 'external' if path.startswith('http') else 'collection'
            out.append(
                f'<div class="header-nav-item header-nav-item--{kind}">'
                f'<a href="{html.escape(href(prefix, path), quote=True)}"{ext_attrs(path)}>{html.escape(title)}</a></div>'
            )
    return '\n'.join(out) + '\n'


def mobile_root(prefix):
    out = []
    for item in MENU:
        if len(item) == 4:
            title, fid, page, _ = item
            out.append(
                '<div class="container header-menu-nav-item ffc-menu-folder">'
                f'<a href="{href(prefix, page)}"><div class="header-menu-nav-item-content">'
                f'<span class="header-nav-folder-title-text">{html.escape(title)}</span></div></a>'
                f'<a class="ffc-menu-arrow" data-folder-id="/{fid}" href="#">'
                f'<span class="visually-hidden">Show {html.escape(title)} pages</span>'
                f'{ARROW.format(side="left")}</a></div>'
            )
        else:
            title, path = item
            kind = 'external' if path.startswith('http') else 'collection'
            out.append(
                f'<div class="container header-menu-nav-item header-menu-nav-item--{kind}">'
                f'<a href="{html.escape(href(prefix, path), quote=True)}"{ext_attrs(path)}>{html.escape(title)}</a></div>'
            )
    return '\n'.join(out) + '\n'


def mobile_folders(prefix):
    out = []
    for item in MENU:
        if len(item) != 4:
            continue
        _, fid, _, children = item
        out.append(f'<div data-folder="/{fid}" class="header-menu-nav-folder">')
        out.append('<div class="header-menu-nav-folder-content">')
        out.append(
            '<div class="header-menu-controls container header-menu-nav-item">'
            '<a class="header-menu-controls-control header-menu-controls-control--active" '
            f'data-action="back" href="#" tabindex="-1">{ARROW.format(side="right")}<span>Back</span></a></div>'
        )
        for label, path in children:
            out.append(
                f'<div class="container header-menu-nav-item"><a href="{href(prefix, path)}" tabindex="-1">'
                f'<div class="header-menu-nav-item-content">{html.escape(label)}</div></a></div>'
            )
        out.append('</div></div>')
    return ''.join(out)


# a11y_fixes.py later adds aria-label to these <nav> tags, so allow attributes.
DESKTOP_RE = re.compile(r'(<nav class="header-nav-list"[^>]*>)(.*?)(</nav>)', re.S)
WRAPPER_RE = re.compile(
    r'(<div class="header-menu-nav-wrapper">)(.*?)(</div>\s*<div class="user-accounts-link header-menu-nav-item)',
    re.S,
)
FOLDERS_RE = re.compile(r'(<div data-folder="/[^"]+" class="header-menu-nav-folder">.*?)(</nav>)', re.S)


def fix_page(page, base):
    text = page.read_text(encoding='utf-8')
    if '<nav class="header-nav-list"' not in text:
        return False
    depth = len(page.relative_to(base).parts) - 1
    prefix = '../' * depth if depth else './'
    new, n1 = DESKTOP_RE.subn(lambda m: m.group(1) + '\n' + desktop(prefix) + m.group(3), text)
    new, n2 = WRAPPER_RE.subn(lambda m: m.group(1) + '\n' + mobile_root(prefix) + m.group(3), new, count=1)
    # The phone menu's sub-folders follow the root folder and end at </nav>.
    start = new.find('<nav class="header-menu-nav-list"')
    head, tail = new[:start], new[start:]
    tail, n3 = FOLDERS_RE.subn(lambda m: mobile_folders(prefix) + '\n' + m.group(2), tail, count=1)
    new = head + tail
    if (n1, n2, n3) != (2, 1, 1):
        raise SystemExit(f'{page}: unexpected menu structure {(n1, n2, n3)}')
    script = f'<script src="{prefix}{MENU_JS}"></script>'
    if script not in new:
        new = new.replace('</body>', script + '</body>', 1)
    if new != text:
        page.write_text(new, encoding='utf-8', newline='')
        return True
    return False


def main(root):
    base = pathlib.Path(root)
    changed = sum(fix_page(p, base) for p in sorted(base.rglob('*.html')))
    print(f'menu rebuilt on {changed} page(s)')
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1] if len(sys.argv) > 1 else 'public'))
