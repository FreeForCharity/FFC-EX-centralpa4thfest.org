#!/usr/bin/env python3
"""Give every sponsor level on /sponsorship/ its own Zeffy button.

Rewrites the two middle sections of the page (recognition levels, and unique
opportunities) as cards, and adds "More ways to support 4th Fest", so that every
published Zeffy form has a place on the site (#124).

What Zeffy can and can't do decides where a button goes:

- A donation form takes an amount in its link (?amount=500), so each Centennial
  Tech Partner button opens the tech form with that level's amount filled in.
- The sponsor form is a ticketing form. It can't be opened at one option, so the
  card says which option to pick. It has no car show or celebrations option.

The Centennial Sweepstakes is a draft in Zeffy and stays off the site until its
official rules are finished.

Run from the repository root, after zeffy_campaigns.py:

    python3 tools/squarespace-capture/sponsor_levels.py public

Running it again changes nothing.
"""

import pathlib
import sys

from zeffy_campaigns import AUCTION, BTN_CLASS, CAR_SHOW, P2P, SPONSOR, VENDOR, VIP, ZEFFY

TECH = ZEFFY + 'donation-form/tech-enablement'
MEMBER = ZEFFY + 'ticketing/friends-of-4th-fest-membership'
SHOP = ZEFFY + 'ticketing/4th-fest-centennial-shop'
DONATE = ZEFFY + 'donation-form/donate-to-make-4th-fest-happen'
DONATE_POPUP = 'https://www.zeffy.com/embed/donation-form/donate-to-make-4th-fest-happen?modal=true'
PARADE = 'https://freedomrisingusa.org/parade-brief'

LEVELS_SECTION = '6af8e1bbd4456a3a9494efdb'
OPPORTUNITIES_SECTION = '6ad15263f23ed97a07370d73'
EMAIL = '<a href="mailto:sponsors@centralpa4thfest.org">sponsors@centralpa4thfest.org</a>'


def tech(amount):
    return f'{TECH}?amount={amount}'


def pick(option):
    return f'In the form, pick “{option}.”'


NO_OPTION = (
    'In the form, pick the recognition level that matches your amount, then email '
    f'{EMAIL} to say it is for the {{}}.'
)

LEVELS = [
    ('Keystone Partner', '$20,000+', 'Become a Keystone Partner'),
    ('Heritage Leader', '$10,000 – $19,999', 'Become a Heritage Leader'),
    ('Valley Champion', '$5,000 – $9,999', 'Become a Valley Champion'),
    ('Community Pioneer', '$2,500 – $4,999', 'Become a Community Pioneer'),
    ('Great Neighbor', '$500 – $2,499', 'Become a Great Neighbor'),
]

# id, title, amount, intro paragraphs, options, note.
# Each option: name (None when the card has only one), amount, text, link, label.
OPPORTUNITIES = [
    (
        'centennial-tech-partners',
        'Centennial Tech Partners',
        '$500 – $10,000',
        [
            'For our 100th year, 4th Fest is having a technology renaissance. We are upgrading '
            'the tools our all-volunteer team runs on: Google Workspace email and shared drives, '
            'volunteer sign-up and scheduling, bookkeeping, phones, on-site kiosks for tickets, '
            'giving and check-in, and our website. Centennial Tech Partners fund that upgrade, so '
            'the fireworks budget stays with the show.'
        ],
        [
            (
                'Presenting Tech Partner', '$10,000',
                '“Technology powered by” your company on every page of centralpa4thfest.org for '
                'the year, recognition in press releases and social media, a thank-you in pre-show '
                'announcements, and VIP passes.',
                tech(10000), 'Become the Presenting Tech Partner',
            ),
            (
                'Website &amp; Kiosk Partner', '$5,000',
                'Your logo on our home page, sponsor page and on-site kiosk screens for the year, '
                'plus social media posts. Covers our website and the kiosks guests use on July 4.',
                tech(5000), 'Become a Website &amp; Kiosk Partner',
            ),
            (
                'Newsletter &amp; Digital Partner', '$2,500',
                'Your logo in every 4th Fest e-newsletter for the year and on our sponsor page. '
                'Supports online tickets, giving and email to thousands of supporters.',
                tech(2500), 'Become a Newsletter &amp; Digital Partner',
            ),
            (
                'Tech Crew Partner', '$500 – $2,499',
                'Equip our volunteer leaders for the year (about $700 covers one lead’s software), '
                'with your name listed as a Centennial Tech Partner on our sponsor page.',
                tech(500), 'Become a Tech Crew Partner',
            ),
        ],
        'The form opens with your level’s amount filled in, and you can change it. Check the '
        'amount and how often it repeats before you pay. In-kind technology is welcome too: event '
        'Wi-Fi, phones, tablets and kiosks, software licenses, bookkeeping help and IT services.',
    ),
    (
        'fireworks-sponsors',
        'Fireworks Sponsors',
        '$500 – $10,000',
        [],
        [
            (
                'Grand Finale Sponsor', '$10,000',
                'Sponsor the grand finale for maximum exposure and recognition! Includes '
                'recognition leading up to and throughout event programming, pre-show '
                'announcements, and a dedicated shoutout right before the grand finale, plus '
                'behind-the-scenes access and “lighting” the fireworks! '
                + pick('Fireworks Grand Finale sponsor'),
                SPONSOR, 'Sponsor the Grand Finale',
            ),
            (
                'Firework Shell Sponsor', '$500 – $1,000',
                'Sponsor a firework shell, receive a replica Centennial fireworks shell, fire a '
                'pre-show shell, and enjoy an exclusive behind-the-scenes tour from our '
                'pyrotechnics team for two people. ' + pick('Firework Shell sponsor'),
                SPONSOR, 'Sponsor a firework shell',
            ),
        ],
        None,
    ),
    (
        'firecracker-4k-sponsors',
        'Firecracker 4K Race Sponsors',
        '$500 – $10,000',
        [
            'Sponsor one of the summer’s most anticipated, family-friendly runs. Gain '
            'high-visibility health and wellness exposure and complimentary race entries.'
        ],
        [
            (
                'Presenting Sponsor', '$10,000',
                'Your company name in all promotions and marketing associated with the Firecracker '
                '4K race, your logo on our race t-shirt co-branded with 4th Fest, and '
                'complimentary VIP experiences and race entries.',
                SPONSOR, 'Present the 4K',
            ),
            (
                'Pace Car Sponsor', '$5,000',
                'Sponsor the pace car as it guides runners and walkers through the scenic '
                'University Park route. Includes your logo on the pace car, pre- and post-race '
                'announcements to thousands of participants and spectators, and social media posts.',
                SPONSOR, 'Sponsor the 4K pace car',
            ),
            (
                'Race Handouts Sponsor', '$2,500',
                'Sponsor fun and engaging handouts, including cowbells and American flags. These '
                'bring lots of smiles and make the start/finish line an energetic and fun '
                'atmosphere.',
                SPONSOR, 'Sponsor the 4K handouts',
            ),
            (
                'Event Sponsor', '$500 – $2,500',
                'Historically our most popular option, including your logo on our race '
                'participants’ t-shirts, race entries, and VIP passes.',
                SPONSOR, 'Become a 4K event sponsor',
            ),
        ],
        pick('Firecracker 4K sponsor')
        + f' Then email {EMAIL} to say which 4K sponsorship you chose.',
    ),
    (
        'car-show-sponsors',
        '4th Fest Car Show Sponsors',
        '$500 – $10,000',
        [],
        [
            (
                'Presenting Sponsor', '$10,000',
                'Be the presenting sponsor of the cruise-in car show. This includes your business '
                'on on-site signage and brand activation, flyers, and dash placards. Connect '
                'directly with car show enthusiasts and event-goers throughout the lead-up and '
                'during the day’s activities. All promotion and marketing associated with the car '
                'show will feature your business.',
                SPONSOR, 'Present the car show',
            ),
            (
                'Event Supporter', '$500 – $5,000',
                'Become an event supporter of the cruise-in car show and help us grow this '
                'exciting feature of 4th Fest.',
                SPONSOR, 'Support the car show',
            ),
        ],
        NO_OPTION.format('car show'),
    ),
    (
        'vip-viewing-sponsor',
        'VIP Viewing Area',
        '$10,000',
        [],
        [
            (
                None, None,
                'Sponsor our VIP viewing areas, where friends and family enjoy the show “under the '
                'stars.” This includes premium branding with your company logo at the grand VIP '
                'entrance, along with exposure throughout our marketing campaigns. Hospitality '
                'includes VIP tickets and parking. ' + pick('VIP Viewing Area sponsor'),
                SPONSOR, 'Sponsor the VIP viewing area',
            ),
        ],
        None,
    ),
    (
        'celebrations-sponsors',
        'Celebrations &amp; Entertainment',
        '$500 – $5,000',
        [],
        [
            (
                None, None,
                'Sponsor celebrations like our legendary free hot dog giveaway, the giant cake, '
                'and giveaways around the festival. Sponsor music and entertainment for the '
                'afternoon as family and friends from across the region enjoy the day and begin to '
                'settle in for the fireworks.',
                SPONSOR, 'Sponsor the celebrations',
            ),
        ],
        NO_OPTION.format('celebrations'),
    ),
    (
        'volunteer-crew-sponsor',
        'Official Volunteer &amp; Crew Support Sponsor',
        '$2,000',
        [],
        [
            (
                None, None,
                'Support the volunteers who make 4th Fest possible. Your sponsorship funds '
                'essential supplies before and during the event, including sunscreen, water, '
                'meals, t-shirts, and the official volunteer appreciation picnic. '
                + pick('Volunteer and Crew Support sponsor'),
                SPONSOR, 'Support the volunteers',
            ),
        ],
        None,
    ),
    (
        'parade-sponsors',
        'Community Parade Sponsors',
        None,
        [],
        [
            (
                None, None,
                'Hosted by our partner, Freedom Rising USA, the parade offers opportunities to '
                'sponsor a marching band, a giant parade balloon, commemorative coins, volunteer '
                'support, or official parade awards celebrating the Best Float and Best Fire '
                'Apparatus. Parade sponsorships are arranged with Freedom Rising USA.',
                PARADE, 'See parade sponsorships',
            ),
        ],
        None,
    ),
]

MORE = [
    (DONATE, 'Donate', 'Give once, monthly or yearly.'),
    (MEMBER, 'Become a member', 'From $25 a year. Renews every year.'),
    (P2P, 'Start a 100 for 100 fundraiser', 'Raise $500 with your own page.'),
    (VIP, 'Buy VIP viewing seats', 'Reserved seats for the 2027 fireworks.'),
    (SHOP, 'Visit the Centennial shop', 'Preorder shirts, hats and pins.'),
    (AUCTION, 'Bid in the Centennial auction', 'Experiences donated by local friends.'),
    (CAR_SHOW, 'Register a car', 'Enter the July 4 cruise-in car show.'),
    (VENDOR, 'Reserve a vendor or food booth', 'Sell or share at the festival.'),
]


def button(url, label):
    popup = f' zeffy-form-link="{DONATE_POPUP}"' if url == DONATE else ''
    return (
        f'<a href="{url}" target="_blank" rel="noopener"{popup} class="{BTN_CLASS}" '
        f'data-ffc="sponsor-level">{label}</a>'
    )


def amount(text):
    return f'<p class="ffc-sponsor-amount">{text}</p>' if text else ''


def levels_html():
    cards = '\n'.join(
        f'<li class="ffc-sponsor-level"><h3>{name}</h3>{amount(price)}{button(SPONSOR, label)}</li>'
        for name, price, label in LEVELS
    )
    return f'''
<div class="ffc-sponsor">
<h2>Sponsorship Recognition Levels</h2>
<p>Each button opens our secure online sponsor form on Zeffy. Pick the same level there. To talk about the amount or a custom package first, call Derek Leonard at 814-571-1521 or email {EMAIL}.</p>
<ul class="ffc-sponsor-levels">
{cards}
</ul>
<h2>Partner Opportunities</h2>
<p>Anchor our historic 100-year milestone across the entire event, including all press releases, prominent website visibility, and exposure across all media promotions, including on-site signage and activation, custom social media and radio campaigns, and mentions in all interviews.</p>
<p><strong>VIP Hospitality</strong> includes a private corporate viewing tent on the grounds, a fully catered BBQ experience for your group, and VIP viewing and parking passes.</p>
</div>
'''


def card_html(card):
    ident, title, price, intro, options, note = card
    parts = [f'<li class="ffc-sponsor-card" id="{ident}">', f'<h3>{title}</h3>', amount(price)]
    parts += [f'<p>{text}</p>' for text in intro]
    for name, option_price, text, url, label in options:
        heading = f'<h4>{name} <span>{option_price}</span></h4>' if name else ''
        parts.append(f'<div class="ffc-sponsor-option">{heading}<p>{text}</p>{button(url, label)}</div>')
    if note:
        parts.append(f'<p class="ffc-sponsor-note">{note}</p>')
    parts.append('</li>')
    return '\n'.join(part for part in parts if part)


def opportunities_html():
    cards = '\n'.join(card_html(card) for card in OPPORTUNITIES)
    more = '\n'.join(f'<li><p>{text}</p>{button(url, label)}</li>' for url, label, text in MORE)
    return f'''
<div class="ffc-sponsor">
<h2>Unique Sponsorship Opportunities</h2>
<ul class="ffc-sponsor-cards">
{cards}
</ul>
<h2 id="more-ways">More Ways to Support 4th Fest</h2>
<ul class="ffc-sponsor-more">
{more}
</ul>
</div>
'''


def replace_section(text, section_id, html):
    """Swap what is inside the section's content box, keeping its wrapper."""
    # The section's own tag; styles name the id too.
    at = text.find(f'data-section-id="{section_id}" data-controller="SectionWrapperController"')
    if at == -1:
        raise SystemExit(f'sponsorship: section {section_id} not found')
    opening = '<div class="content">'
    start = text.find(opening, at)
    end = text.find('</section>', at)
    if start == -1 or start > end:
        raise SystemExit(f'sponsorship: section {section_id} has no content box')
    return text[: start + len(opening)] + html + '</div>\n  </div>\n' + text[end:]


def main(root):
    path = pathlib.Path(root) / 'sponsorship' / 'index.html'
    text = path.read_text(encoding='utf-8')
    new = replace_section(text, LEVELS_SECTION, levels_html())
    new = replace_section(new, OPPORTUNITIES_SECTION, opportunities_html())
    if new != text:
        path.write_text(new, encoding='utf-8', newline='')
        print(f'updated {path}')
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1] if len(sys.argv) > 1 else 'public'))
