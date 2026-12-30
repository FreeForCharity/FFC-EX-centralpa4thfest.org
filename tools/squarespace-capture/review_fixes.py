#!/usr/bin/env python3
"""Fixes from the pre-cutover review rounds (Dec 2026) on the copied pages.

- Removes Squarespace's editor-only "needs a storage option" warning. CSS hid
  it from visitors, but it was still in the page for search engines.
- Firecracker 4K: the age group read "19, 29"; it is 19-29.
- Board page: "SCOTT LYKENS" in the same letter case as everyone else.
- Small slips in the copied text: a missing full stop, "4thFest" for
  "4th Fest", stray capitals and spaces.
- Fireworks: "$125000- $140000" with separators, as on the Zeffy pages.
- Search and link-preview descriptions: the parade page still announced the
  2024 parade and a route download it doesn't have; the fireworks and
  sponsorship ones said almost nothing.
- Link previews: the volunteer page showed a car show poster (1.3 MB), and
  every page asked for a small thumbnail although the pictures are wide.
- Squarespace editor data nothing here reads (up to 1.4 MB of a page's HTML)
  and the leftovers of its reCAPTCHA badge.
- Sponsorship heading: on phones the email address split inside a word; it now
  breaks after the @.
- Heading levels that skipped a step for screen readers get an aria-level;
  they look the same.

Run from the repository root:

    python3 tools/squarespace-capture/review_fixes.py public

Running it again changes nothing.
"""

import pathlib
import re
import sys

BLOCK_STATUS = re.compile(
    r'<div class="sqs-blockStatus">\s*<div class="sqs-blockStatus-box">'
    r'\s*<div class="sqs-blockStatus-box-title">[^<]*</div>'
    r'\s*<div class="sqs-blockStatus-box-message">.*?</div>\s*</div>\s*</div>',
    re.S,
)

REPLACEMENTS = {
    'firecracker-4k': [
        ('15-18, 19, 29, 30-39', '15-18, 19-29, 30-39'),
        ('Top male (1) and Female (1)', 'Top male (1) and female (1)'),
    ],
    'board-committees': [('SCOTT LYKENS', 'Scott Lykens')],
    'fireworks': [
        ('$125000- $140000', '$125,000 to $140,000'),
        ('</a>  99.5/ 107.5,', '</a> 99.5/107.5,'),
    ],
    'proud-american-fund': [
        ('sponsor of the 4thFest event', 'sponsor of the 4th Fest event'),
        ('encourage you to give back</p>', 'encourage you to give back.</p>'),
    ],
    'sponsorship': [
        (
            'or email sponsors@centralpa4thfest.org</h3>',
            'or email <span class="ffc-heading-email">sponsors@<wbr>centralpa4thfest.org</span></h3>',
        ),
    ],
    'volunteer-opportunities': [('Available Volunteer opportunities', 'Available volunteer opportunities')],
}

EDITOR_DATA = re.compile(r'\s+data-(?:current-styles|current-context|language-picker)="[^"]*"')
RECAPTCHA_STYLE = re.compile(r'<style id="forms-grecaptcha-badge-style">.*?</style>', re.S)
RECAPTCHA_BADGE = re.compile(
    r'<div><div class="grecaptcha-badge".*?</textarea></div><iframe style="display: none;"></iframe></div>', re.S
)

# (page, heading tag, words the heading starts with or None for the FAQ rows, level)
HEADING_LEVELS = [
    ('.', 'h1', 'July 4, 2027', 2),
    ('contact', 'h3', 'Get involved', 2),
    ('contact', 'h3', 'Follow us', 2),
    ('parade', 'h4', 'Keep the tradition going', 2),
    ('sponsorship', 'h3', 'Sponsorship Opportunities', 2),
    ('firecracker-4k', 'h4', None, 3),
    ('firecracker-car-show', 'h4', None, 3),
]


def fix_headings(text, name):
    for page, tag, words, level in HEADING_LEVELS:
        if page != name:
            continue

        def add_level(match, words=words, level=level):
            attrs, body = match.group(1), match.group(2)
            plain = re.sub(r'<[^>]+>', '', body).strip()
            wanted = plain.startswith(words) if words else 'accordion-item__title-wrapper' in attrs
            if not wanted or 'aria-level=' in attrs:
                return match.group(0)
            return f'<{tag} role="heading" aria-level="{level}"{attrs}>{body}</{tag}>'

        text = re.sub(rf'<{tag}\b([^>]*)>(.*?)</{tag}>', add_level, text, flags=re.S)
    return text


DESCRIPTIONS = {
    'parade': (
        'The Independence Day Parade in State College, hosted by Freedom Rising USA with Central PA 4th Fest. '
        'See how to register for the parade.'
    ),
    'fireworks': (
        'The Central PA 4th Fest fireworks light up Medlar Field in State College on July 4, 2027, '
        '100 years after the first show. See how the show is made and how to help pay for it.'
    ),
    'sponsorship': (
        'Sponsor the 2027 Centennial of Central PA 4th Fest in State College: recognition levels from $500, '
        'plus the fireworks, Firecracker 4K, car show and more.'
    ),
}
DESCRIPTION_TAG = re.compile(r'(<meta\b[^>]*(?:name|property|itemprop)="(?:og:|twitter:)?description"[^>]*content=")[^"]*(")')
CAR_SHOW_POSTER = 'static1.squarespace.com/Car_Show_Registrations-19f0799590.png'
FIREWORKS_PHOTO = 'static1.squarespace.com/Kevin-Reilly-4thFest2023_Fireworks-0766635a52.jpg'


def fix_head(text, name):
    end = text.find('</head>')
    head = text[:end]
    if name in DESCRIPTIONS:
        head = DESCRIPTION_TAG.sub(lambda m: m.group(1) + DESCRIPTIONS[name] + m.group(2), head)
    if name == 'volunteer-opportunities':
        head = head.replace(CAR_SHOW_POSTER, FIREWORKS_PHOTO)
        head = head.replace('og:image:width" content="1080"', 'og:image:width" content="1500"')
        head = head.replace('og:image:height" content="1080"', 'og:image:height" content="1002"')
    head = re.sub(r'(name="twitter:card" content=")summary(")', r'\1summary_large_image\2', head)
    return head + text[end:]


def main(root):
    base = pathlib.Path(root)
    for page in sorted(base.rglob('index.html')):
        text = page.read_text(encoding='utf-8')
        name = page.parent.relative_to(base).as_posix()
        new = fix_head(BLOCK_STATUS.sub('', text), name)
        for leftover in (EDITOR_DATA, RECAPTCHA_STYLE, RECAPTCHA_BADGE):
            new = leftover.sub('', new)
        new = fix_headings(new, name)
        for old, fixed in REPLACEMENTS.get(name, []):
            new = new.replace(old, fixed)
        if new != text:
            page.write_text(new, encoding='utf-8', newline='')
            print(f'updated {page}')


if __name__ == '__main__':
    main(sys.argv[1] if len(sys.argv) > 1 else 'public')
