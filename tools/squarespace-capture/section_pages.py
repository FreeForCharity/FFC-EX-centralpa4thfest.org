#!/usr/bin/env python3
"""Create the pages behind the menu words Events and About.

On Squarespace these words were folders: they opened a list and had no page of
their own. Each now opens a page that introduces the pages under it. Sponsor
opens /sponsorship/, which already did that job.

The header, menu, footer and head tags come from the finished Contact page, so
run this after any script that changes every page. The wording comes from the
home page and the pages themselves: change it there and here together.

Run from the repository root:

    python3 tools/squarespace-capture/section_pages.py public

Running it again rebuilds both pages.
"""

import html
import pathlib
import re
import sys

from site_menu import VIP

IMAGES = '../_site-assets/images.squarespace-cdn.com/'

# (title, address, text, picture, picture description); no picture: None, None.
EVENTS = [
    (
        'Firecracker 4K',
        '../firecracker-4k/',
        'A run/walk for all ages and skill levels through the Penn State University Park campus, '
        'starting and finishing just outside Beaver Stadium.',
        '01-4k-start-line-8e8b2362da.webp',
        'Runners leaving the Firecracker 4K start line',
    ),
    (
        'Parade',
        '../parade/',
        'The Independence Day Parade, hosted by Freedom Rising. See how to register for the parade.',
        '09-parade-color-guard-post245-56e66b535d.webp',
        'A color guard carrying flags in the parade',
    ),
    (
        'Car Show',
        '../firecracker-car-show/',
        'The Centennial Cruise-in Car Show at Medlar Field, from 4 to 8 PM. '
        'Registration is $20 per vehicle and supports the fireworks.',
        '08-carshow-teal-wagon-stadium-43294a1428.webp',
        'A teal station wagon at the car show, with Beaver Stadium behind it',
    ),
    (
        'Celebrations',
        '../celebrations/',
        'The free hot dog giveaway, the giant cake, and music and entertainment throughout the afternoon.',
        '07-parade-float-bubbles-135a6f17aa.webp',
        'A family waving among soap bubbles',
    ),
    (
        '4th Fest Fireworks',
        '../fireworks/',
        'The final piece of the day: our show at Medlar Field, choreographed to music. '
        'See how it is made and how to help pay for it.',
        'Kevin_Reilly_4thFest2023_Fireworks2-c193c7c082.webp',
        'Fireworks in many colors filling the night sky',
    ),
    (
        'VIP Viewing Tickets',
        VIP,
        'Buy VIP viewing seats for the fireworks. This opens our ticket page on Zeffy.',
        'Carolyn_Todd-Larson_Fireworks-58dac98e02.webp',
        'Red and blue fireworks bursting in the night sky',
    ),
    (
        'Photos',
        '../photos/',
        'The race, the parade, the celebrations and the fireworks, by the State College Photo Club '
        'and local photographers.',
        'LisaCirincione_Parade8-dce56f7c4e.webp',
        'Clowns on a parade truck outside Beaver Stadium',
    ),
]

ABOUT = [
    ('Board & Committee', '../board-committees/', 'Meet the volunteers who run 4th Fest.', None, None),
    ('Contact', '../contact/', 'Email the team that can answer your question.', None, None),
    ('Volunteer', '../volunteer-opportunities/', 'See the ways to help and sign up.', None, None),
]

EVENTS_INTRO = '''
        <h1>Events</h1>
        <p class="sqsrte-large">Join us on July 4, 2027, for the race, the parade, the car show, the celebrations and the fireworks. Pick an event to learn more.</p>
        <p>Details on cost, parking, the rain plan and the fireworks start time will be posted here.</p>
'''

ABOUT_INTRO = f'''
        <div class="ffc-section-intro">
          <div>
            <h1>About 4th Fest</h1>
            <p class="sqsrte-large">4th Fest is an experience and a tradition for locals and visitors to come together around Medlar Field at Penn State's University Park campus to celebrate our country and our community, and to honor our military and veterans.</p>
            <p>In 2027 we honor 100 years of community-organized fireworks and festivities in Happy Valley. Civic groups like the Alpha Fire Company and Sunrise Kiwanis Club have carried the tradition forward since 1927, followed by The Great American 4th of July and, today, the Central PA 4th Fest.</p>
            <p>Central PA 4th Fest is an all-volunteer 501(c)(3). 100% of funding comes from donations, grants, community partners, sponsorships and event operations.</p>
          </div>
          <img src="{IMAGES}04-flag-beaver-stadium-6592749e87.webp" alt="A large American flag flying beside Beaver Stadium" width="750" height="500">
        </div>
'''

# address: (title, search description, introduction, cards)
PAGES = {
    'events': (
        'Events',
        'Everything happening at Central PA 4th Fest on July 4, 2027: the Firecracker 4K, the parade, '
        'the car show, celebrations, the fireworks and VIP viewing.',
        EVENTS_INTRO,
        EVENTS,
    ),
    'about': (
        'About',
        'About Central PA 4th Fest, the all-volunteer nonprofit behind the Independence Day celebration '
        'in State College, PA, a tradition since 1927.',
        ABOUT_INTRO,
        ABOUT,
    ),
}


def card(title, address, text, picture, alt, first=False):
    # The first picture is on screen as the page opens, so it doesn't wait.
    when = 'fetchpriority="high"' if first else 'loading="lazy"'
    image = (
        f'<img src="{IMAGES}{picture}" alt="{html.escape(alt)}" width="750" height="500" {when}>'
        if picture
        else ''
    )
    return (
        f'          <li>{image}<h2><a href="{html.escape(address)}">{html.escape(title)}</a></h2>'
        f'<p>{html.escape(text, quote=False)}</p></li>\n'
    )


def body(intro, cards):
    return (
        '\n<section class="page-section ffc-section" data-section-theme="white">\n'
        '  <div class="content-wrapper">\n    <div class="content">\n      <div class="sqs-html-content">'
        f'{intro}        <ul class="ffc-section-cards">\n'
        + ''.join(card(*c, first=i == 0) for i, c in enumerate(cards))
        + '        </ul>\n      </div>\n    </div>\n  </div>\n</section>\n'
    )


def sub(pattern, repl, text, count):
    new, n = re.subn(pattern, repl, text)
    if n != count:
        raise SystemExit(f'expected {count} of {pattern}, found {n}')
    return new


def build(shell, address, title, description, intro, cards):
    start = shell.find('<article class="page-regions"')
    end = shell.find('</article>', start)
    if start == -1 or end == -1:
        raise SystemExit('could not find the page body in contact')
    start = shell.find('>', start) + 1
    page = shell[:start] + body(intro, cards) + shell[end:]
    full = f'{title} — Central PA 4th Fest'
    page = sub(r'<title>[^<]*</title>', f'<title>{full}</title>', page, 1)
    page = sub(
        r'(<meta (?:property="og:title"|itemprop="name"|name="twitter:title") content=")[^"]*',
        lambda m: m.group(1) + full,
        page,
        3,
    )
    page = sub(
        r'(<meta (?:name="description"|property="og:description"|name="twitter:description") content=")[^"]*',
        lambda m: m.group(1) + html.escape(description),
        page,
        3,
    )
    return sub(r'(https://centralpa4thfest\.org)/contact\b', rf'\1/{address}', page, 4)


def main(root):
    base = pathlib.Path(root)
    shell = (base / 'contact' / 'index.html').read_text(encoding='utf-8')
    for address, content in PAGES.items():
        target = base / address / 'index.html'
        target.parent.mkdir(exist_ok=True)
        target.write_text(build(shell, address, *content), encoding='utf-8', newline='')
        print(f'wrote {target}')
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1] if len(sys.argv) > 1 else 'public'))
