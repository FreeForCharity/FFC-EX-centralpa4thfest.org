#!/usr/bin/env python3
"""Small content fixes on the copied pages (#52, #53, #54).

- Firecracker 4K: a "Register on RunSignup" button under the page heading.
- Home page: each event in the hero list links to its page; VIP Viewing links
  to the sponsorship page until it has its own page.
- Celebrations: its title and social titles said "Firecracker Car Show".

Run from the repository root:

    python3 tools/squarespace-capture/content_fixes.py public

Running it again changes nothing.
"""

import pathlib
import sys

RUNSIGNUP = 'https://runsignup.com/Race/PA/UniversityPark/Firecracker4K4thFest'

REGISTER = (
    '<p style="margin-top: 1.2em;"><a href="' + RUNSIGNUP + '" target="_blank" rel="noopener" '
    'class="sqs-block-button-element--medium sqs-button-element--primary sqs-block-button-element" '
    'data-ffc="register-4k">Register on RunSignup</a></p>'
)

EVENTS = [
    ('Firecracker 4K Race', 'firecracker-4k/'),
    ('Freedom Rising Parade', 'parade/'),
    ('Cruise-in Car Show', 'firecracker-car-show/'),
    ('Celebrations', 'celebrations/'),
    ('VIP Viewing', 'sponsorship/'),  # zeffy_campaigns.py points this at the VIP ticket page
    ('Fireworks', 'fireworks/'),
]
EVENT_TEXT = ' • '.join(name for name, _ in EVENTS)
LINK_STYLE = 'color: inherit; text-decoration: underline; text-underline-offset: 0.15em;'


def edit(path, fn):
    text = path.read_text(encoding='utf-8')
    new = fn(text)
    if new != text:
        path.write_text(new, encoding='utf-8', newline='')
        print(f'updated {path}')


def fix_4k(text):
    if 'data-ffc="register-4k"' in text:
        return text
    heading = '>Firecracker 4K • July 4, 2027</h2>'
    if heading not in text:
        raise SystemExit('4K heading not found')
    return text.replace(heading, heading + REGISTER, 1)


def fix_home(text):
    if f'>{EVENT_TEXT}</p>' not in text:
        return text  # already linked
    links = ' • '.join(f'<a href="./{path}" style="{LINK_STYLE}">{name}</a>' for name, path in EVENTS)
    return text.replace(f'>{EVENT_TEXT}</p>', f'>{links}</p>', 1)


def fix_celebrations(text):
    return text.replace('Firecracker Car Show — Central PA 4th Fest', 'Celebrations — Central PA 4th Fest')


def main(root):
    base = pathlib.Path(root)
    edit(base / 'firecracker-4k' / 'index.html', fix_4k)
    edit(base / 'index.html', fix_home)
    edit(base / 'celebrations' / 'index.html', fix_celebrations)
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1] if len(sys.argv) > 1 else 'public'))
