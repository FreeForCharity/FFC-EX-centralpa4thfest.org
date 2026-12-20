#!/usr/bin/env python3
"""Add schema.org structured data (JSON-LD) to the copied pages (issue #130).

Every copied page gets one block describing the charity (NGO) and the site.
The home page also gets the July 4, 2027 Centennial event, so Google can show
it in event results. The event has a date but no start time yet: add one here
when the schedule is set, and run this again.

URLs use the www address, the same as the pages' canonical links, so they are
right from cutover on.

    python3 tools/squarespace-capture/structured_data.py public

Running it again replaces the block, so edits here always win.
"""

import json
import pathlib
import re
import sys

SITE = 'https://www.centralpa4thfest.org'
ORG_ID = f'{SITE}/#organization'
LOGO = f'{SITE}/_site-assets/images.squarespace-cdn.com/4thFest_Logo-badebd1bc6.webp'
PHOTO = f'{SITE}/_site-assets/static1.squarespace.com/Kevin-Reilly-4thFest2023_Fireworks-0766635a52.jpg'

ORGANIZATION = {
    '@type': 'NGO',
    '@id': ORG_ID,
    'name': 'Central PA 4th Fest',
    'legalName': 'Central Pennsylvania July 4th, Inc.',
    'url': f'{SITE}/',
    'logo': LOGO,
    'taxID': '25-1875596',
    'foundingDate': '2000-10-06',
    'address': {
        '@type': 'PostalAddress',
        'addressLocality': 'State College',
        'addressRegion': 'PA',
        'addressCountry': 'US',
    },
    'sameAs': [
        'https://www.facebook.com/CentralPA4thFest',
        'https://www.instagram.com/centralpa4thfest',
        'https://x.com/4thfest',
        'https://www.youtube.com/@4thFest',
        'https://app.candid.org/profile/7287467/central-pennsylvania-july-4th-inc-25-1875596',
    ],
}

WEBSITE = {
    '@type': 'WebSite',
    '@id': f'{SITE}/#website',
    'name': 'Central PA 4th Fest',
    'url': f'{SITE}/',
    'publisher': {'@id': ORG_ID},
}

VENUE = {
    '@type': 'Place',
    'name': 'Medlar Field at Lubrano Park',
    'address': {
        '@type': 'PostalAddress',
        'streetAddress': '701 Porter Road',
        'addressLocality': 'University Park',
        'addressRegion': 'PA',
        'postalCode': '16802',
        'addressCountry': 'US',
    },
}

EVENT = {
    '@type': 'Event',
    'name': 'Central PA 4th Fest 2027: 100 Years of Fireworks',
    'description': (
        "State College's Independence Day celebration, with fireworks every year "
        'since 1927: the Firecracker 4K, the parade, a car show, family activities '
        'and the fireworks show at Medlar Field.'
    ),
    'startDate': '2027-07-04',
    'endDate': '2027-07-04',
    'eventStatus': 'https://schema.org/EventScheduled',
    'eventAttendanceMode': 'https://schema.org/OfflineEventAttendanceMode',
    'isAccessibleForFree': True,
    'location': VENUE,
    'image': [PHOTO],
    'organizer': {'@id': ORG_ID},
    'url': f'{SITE}/',
}

BLOCK_RE = re.compile(r'<script type="application/ld\+json" id="ffc-jsonld">.*?</script>\n?', re.S)
STUB_MARKER = '<!-- ffc-redirect -->'


def block(home: bool) -> str:
    graph = [ORGANIZATION, WEBSITE] + ([EVENT] if home else [])
    data = json.dumps({'@context': 'https://schema.org', '@graph': graph}, ensure_ascii=False)
    # A literal "</" would end the script element early.
    data = data.replace('</', '<\\/')
    return f'<script type="application/ld+json" id="ffc-jsonld">{data}</script>\n'


def main(root: str) -> int:
    base = pathlib.Path(root)
    changed = 0
    for page in sorted(base.rglob('index.html')):
        rel = page.relative_to(base)
        if rel.parts[0].startswith('_'):
            continue
        text = page.read_text(encoding='utf-8')
        if STUB_MARKER in text or '</head>' not in text:
            continue
        new = BLOCK_RE.sub('', text)
        new = new.replace('</head>', block(rel == pathlib.Path('index.html')) + '</head>', 1)
        if new != text:
            page.write_text(new, encoding='utf-8', newline='')
            changed += 1
    print(f'structured data on {changed} page(s)')
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1] if len(sys.argv) > 1 else 'public'))
