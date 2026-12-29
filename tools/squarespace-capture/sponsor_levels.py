#!/usr/bin/env python3
"""Give every sponsor level on /sponsorship/ its own Zeffy button.

Rewrites the two middle sections of the page: how the kinds of sponsorship
differ, the recognition levels, the unique opportunities, and the yearly "Sponsor
an admin" appeal. "More ways to support 4th Fest" gives every other published
Zeffy form a place on the site (#124).

What Zeffy can and can't do decides where a button goes:

- A donation form takes an amount in its link (?amount=500), so each Centennial
  Tech Partner button opens the tech form with that level's amount filled in.
- The sponsor form is a ticketing form. It can't be opened at one option, so the
  card says which option to pick. It has no car show or celebrations option.
- Neither link can ask for a yearly gift. That is a setting on the tech form.

Sponsor buttons open the form over the page (_site-assets/ffc/zeffy-popup.js),
with the same instructions repeated above it. Without the script they are links.

The Centennial Sweepstakes is a draft in Zeffy and stays off the site until its
official rules are finished.

Run from the repository root, after zeffy_campaigns.py:

    python3 tools/squarespace-capture/sponsor_levels.py public

Running it again changes nothing.
"""

import pathlib
import re
import sys

from zeffy_campaigns import AUCTION, BTN_CLASS, CAR_SHOW, P2P, SPONSOR, VENDOR, VIP, ZEFFY

TECH = ZEFFY + 'donation-form/tech-enablement'
MEMBER = ZEFFY + 'ticketing/friends-of-4th-fest-membership'
SHOP = ZEFFY + 'ticketing/4th-fest-centennial-shop'
DONATE = ZEFFY + 'donation-form/donate-to-make-4th-fest-happen'
DONATE_POPUP = 'https://www.zeffy.com/embed/donation-form/donate-to-make-4th-fest-happen?modal=true'
PARADE = 'https://freedomrisingusa.org/parade-brief'
CODE = 'https://github.com/FreeForCharity/FFC-EX-centralpa4thfest.org'

LEVELS_SECTION = '6af8e1bbd4456a3a9494efdb'
OPPORTUNITIES_SECTION = '6ad15263f23ed97a07370d73'
EMAIL = '<a href="mailto:sponsors@centralpa4thfest.org">sponsors@centralpa4thfest.org</a>'


GET = '<strong>What you get:</strong> '


def tech(amount):
    return f'{TECH}?amount={amount}'


def pick(option):
    return f'In the form, pick “{option}.”'


# The three kinds of sponsorship: title, amount, what you support, what you get,
# how you pay, link to the section, label.
KINDS = [
    (
        'Recognition levels', '$500 – $20,000+',
        'The whole celebration: the fireworks, the race, the car show and everything between.',
        'Recognition that covers the whole event and grows with your gift. We build the package '
        'with you.',
        'One payment for 2027.',
        '#recognition-levels', 'See the recognition levels',
    ),
    (
        'Unique opportunities', '$500 – $10,000',
        'One part of the day that you choose, such as the Grand Finale or the 4K pace car.',
        'Your name on that part of the day, and the benefits written beside it.',
        'One payment for 2027.',
        '#unique-opportunities', 'See the unique opportunities',
    ),
    (
        'Centennial Tech Partners', '$500 – $10,000 a year',
        'The volunteer admins and the technology that run 4th Fest all year.',
        'Year-round recognition online, from our sponsor page up to every page of our website.',
        'A yearly gift.',
        '#centennial-tech-partners', 'Sponsor an admin',
    ),
]

# What a recognition package draws on, from the sponsorship text 4th Fest wrote
# for 2027. It doesn't say which level gets what, so the page doesn't either.
PACKAGE = [
    ('In the news', 'Your name in all press releases and mentions in all interviews.'),
    ('Online', 'Prominent visibility on our website and custom social media campaigns.'),
    ('On the air', 'Custom radio campaigns.'),
    ('At the festival', 'On-site signage and brand activation.'),
    (
        'VIP hospitality',
        'A private corporate viewing tent on the grounds, a fully catered BBQ for your group, and '
        'VIP viewing and parking passes.',
    ),
]

# name, amount, what sets it apart, what the same amount can sponsor, label.
LEVELS = [
    (
        'Keystone Partner', '$20,000+',
        'Our highest level, for a company that wants to anchor the whole Centennial.',
        'any two $10,000 opportunities, such as the Grand Finale and the VIP viewing area.',
        'Become a Keystone Partner',
    ),
    (
        'Heritage Leader', '$10,000 – $19,999',
        'Our second-highest level, for a company that wants to lead.',
        'the Grand Finale, the VIP viewing area, or the presenting spot at the 4K or the car show.',
        'Become a Heritage Leader',
    ),
    (
        'Valley Champion', '$5,000 – $9,999',
        'Our middle level, for a business ready to stand out.',
        'the 4K pace car, the celebrations and music, or the car show.',
        'Become a Valley Champion',
    ),
    (
        'Community Pioneer', '$2,500 – $4,999',
        'For a growing business that wants to be seen on the Fourth.',
        'the 4K race handouts, the celebrations and music, or the car show.',
        'Become a Community Pioneer',
    ),
    (
        'Great Neighbor', '$500 – $2,499',
        'For any business that wants to be part of the 100th.',
        'a firework shell, the 4K, or our volunteers and crew.',
        'Become a Great Neighbor',
    ),
]

# What one volunteer admin's tools cost in a year: twelve times the monthly
# figures on the tech form, rounded. The website plan and email campaign tool are
# left out because they end when the site leaves Squarespace.
ADMIN_COSTS = [
    ('Antigravity AI coding seat', 'Builds and maintains our website and tools', 300),
    ('Volunteer sign-up tool', 'One admin’s share of a plan that four admins use', 90),
    ('Google Workspace with Gemini', 'Email, shared drives, documents and AI help', 42),
    ('Web domain', 'One admin’s share of centralpa4thfest.org', 10),
]
ADMIN_TOTAL = sum(cost for _, _, cost in ADMIN_COSTS)

# id, title, amount, intro paragraphs, options, note.
# Each option: name (None when the card has only one), amount, text, link, label.
OPPORTUNITIES = [
    (
        'fireworks-sponsors',
        'Fireworks Sponsors',
        '$500 – $10,000',
        [],
        [
            (
                'Grand Finale Sponsor', '$10,000',
                'Sponsor the grand finale for maximum exposure and recognition! '
                + GET + 'recognition leading up to and throughout event programming, pre-show '
                'announcements, a dedicated shoutout right before the grand finale, '
                'behind-the-scenes access, and “lighting” the fireworks! '
                + pick('Fireworks Grand Finale sponsor'),
                SPONSOR, 'Sponsor the Grand Finale',
            ),
            (
                'Firework Shell Sponsor', '$500 – $1,000',
                'Sponsor one of the shells in the show. ' + GET + 'a replica Centennial fireworks '
                'shell, the chance to fire a pre-show shell, and an exclusive behind-the-scenes '
                'tour for two from our pyrotechnics team. ' + pick('Firework Shell sponsor'),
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
                'Put your name on the race itself. ' + GET + 'your company name in all promotions and marketing associated with the Firecracker '
                '4K race, your logo on our race t-shirt co-branded with 4th Fest, and '
                'complimentary VIP experiences and race entries. '
                + pick('Firecracker 4K Presenting Sponsor'),
                SPONSOR, 'Present the 4K',
            ),
            (
                'Pace Car Sponsor', '$5,000',
                'Sponsor the pace car as it guides runners and walkers through the scenic '
                'University Park route. ' + GET + 'your logo on the pace car, pre- and post-race '
                'announcements to thousands of participants and spectators, and social media posts. '
                + pick('Firecracker 4K Pace Car Sponsor'),
                SPONSOR, 'Sponsor the 4K pace car',
            ),
            (
                'Race Handouts Sponsor', '$2,500',
                'Sponsor fun and engaging handouts, including cowbells and American flags. These '
                'bring lots of smiles and make the start/finish line an energetic and fun '
                'atmosphere. After you sign up, we plan your recognition with you. '
                + pick('Firecracker 4K Race Handouts Sponsor'),
                SPONSOR, 'Sponsor the 4K handouts',
            ),
            (
                'Event Sponsor', '$500 – $2,500',
                'Historically our most popular option. ' + GET + 'your logo on our race '
                'participants’ t-shirts, race entries, and VIP passes. '
                + pick('Firecracker 4K Event Sponsor'),
                SPONSOR, 'Become a 4K event sponsor',
            ),
        ],
        None,
    ),
    (
        'car-show-sponsors',
        '4th Fest Car Show Sponsors',
        '$500 – $10,000',
        [],
        [
            (
                'Presenting Sponsor', '$10,000',
                'Be the presenting sponsor of the cruise-in car show and connect directly '
                'with car show enthusiasts and event-goers. ' + GET + 'your business on on-site '
                'signage and brand activation, flyers, and dash placards, and in all promotion and '
                'marketing for the car show, through the lead-up and on the day. '
                + pick('Car Show Presenting Sponsor'),
                SPONSOR, 'Present the car show',
            ),
            (
                'Event Supporter', '$500 – $5,000',
                'Become an event supporter of the cruise-in car show and help us grow this '
                'exciting feature of 4th Fest. After you sign up, we plan your recognition with you. '
                + pick('Car Show Event Supporter'),
                SPONSOR, 'Support the car show',
            ),
        ],
        None,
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
                'stars.” ' + GET + 'premium branding with your company logo at the grand VIP '
                'entrance, along with exposure throughout our marketing campaigns, with '
                'VIP tickets and parking. ' + pick('VIP Viewing Area sponsor'),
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
                'settle in for the fireworks. After you sign up, we plan your recognition with you. '
                + pick('Celebrations and Entertainment Sponsor'),
                SPONSOR, 'Sponsor the celebrations',
            ),
        ],
        None,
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
                'After you sign up, we plan your recognition with you. '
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

# name, amount, text, link, label.
TECH_LEVELS = [
    (
        'Presenting Tech Partner', '$10,000 a year',
        GET + '“Technology powered by” your company on every page of centralpa4thfest.org for '
        'the year, recognition in press releases and social media, a thank-you in pre-show '
        'announcements, and VIP passes.',
        tech(10000), 'Become the Presenting Tech Partner',
    ),
    (
        'Website &amp; Kiosk Partner', '$5,000 a year',
        GET + 'your logo on our home page, sponsor page and on-site kiosk screens for the year, '
        'plus social media posts. Covers our website and the kiosks guests use on July 4.',
        tech(5000), 'Become a Website &amp; Kiosk Partner',
    ),
    (
        'Newsletter &amp; Digital Partner', '$2,500 a year',
        GET + 'your logo in every 4th Fest e-newsletter for the year and on our sponsor page. '
        'Supports online tickets, giving and email to thousands of supporters.',
        tech(2500), 'Become a Newsletter &amp; Digital Partner',
    ),
    (
        'Tech Crew Partner', '$500 – $2,499 a year',
        'Equip one volunteer admin for a year. ' + GET + 'your name listed as a Centennial Tech '
        'Partner on our sponsor page.',
        tech(500), 'Become a Tech Crew Partner',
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


def button(url, label, title=None, note=None):
    popup = f' zeffy-form-link="{DONATE_POPUP}"' if url == DONATE else ''
    if title:
        popup = f' data-zeffy-popup="{title}" data-zeffy-note="{note}"'
    return (
        f'<a href="{url}" target="_blank" rel="noopener"{popup} class="{BTN_CLASS}" '
        f'data-ffc="sponsor-level">{label}</a>'
    )


def amount(text):
    return f'<p class="ffc-sponsor-amount">{text}</p>' if text else ''


def plain(html):
    """Text for an attribute: no tags."""
    return re.sub(r'<[^>]+>', '', html)


def tech_button(url, label, name, price):
    note = f'{price}. This is a yearly gift: check that the form says yearly before you pay.'
    return button(url, label, name, note)


def levels_html():
    kinds = '\n'.join(
        f'<li><h3>{title}</h3>{amount(price)}'
        f'<dl><dt>What you support</dt><dd>{support}</dd>'
        f'<dt>What you get</dt><dd>{get}</dd>'
        f'<dt>How you give</dt><dd>{pay}</dd></dl>'
        f'<a class="ffc-sponsor-jump" href="{href}">{label}</a></li>'
        for title, price, support, get, pay, href, label in KINDS
    )
    package = '\n'.join(f'<li><strong>{name}.</strong> {text}</li>' for name, text in PACKAGE)
    cards = '\n'.join(
        f'<li class="ffc-sponsor-level"><h3>{name}</h3>{amount(price)}<p>{who}</p>'
        f'<p><strong>The same amount can also sponsor</strong> {same}</p>'
        + button(SPONSOR, label, name, f'{price}. {pick(name + " sponsor")}')
        + '</li>'
        for name, price, who, same, label in LEVELS
    )
    return f'''
<div class="ffc-sponsor">
<h2>Three Ways to Sponsor</h2>
<p>Support the whole celebration, put your name on one part of the day, or equip the volunteers who run it all year.</p>
<ul class="ffc-sponsor-kinds">
{kinds}
</ul>
<h2 id="recognition-levels">Recognition Levels: Support the Whole Celebration</h2>
<p>Your gift backs all of 4th Fest, and the amount sets your level. Recognition increases with your level of investment. Every business is different, so after you sign up we collect your logo and plan your package with you. It can draw on:</p>
<ul class="ffc-sponsor-package">
{package}
</ul>
<p>To plan a package first, call Derek Leonard at 814-571-1521 or email {EMAIL}.</p>
<ul class="ffc-sponsor-levels">
{cards}
</ul>
</div>
'''


def card_html(card):
    ident, title, price, intro, options, note = card
    parts = [f'<li class="ffc-sponsor-card" id="{ident}">', f'<h3>{title}</h3>', amount(price)]
    parts += [f'<p>{text}</p>' for text in intro]
    for name, option_price, text, url, label in options:
        heading = f'<h4>{name} <span>{option_price}</span></h4>' if name else ''
        if url == SPONSOR:
            # The popup covers the card, so it repeats which option to pick.
            how = note or text[text.index('In the form, pick') :]
            form_note = plain(f'{option_price or price}. {how}')
            link = button(url, label, f'{title}: {name}' if name else title, form_note)
        else:
            link = button(url, label)
        parts.append(f'<div class="ffc-sponsor-option">{heading}<p>{text}</p>{link}</div>')
    if note:
        parts.append(f'<p class="ffc-sponsor-note">{note}</p>')
    parts.append('</li>')
    return '\n'.join(part for part in parts if part)


def tech_html():
    rows = '\n'.join(
        f'<tr><th scope="row">{tool}<span>{use}</span></th><td>${cost}</td></tr>'
        for tool, use, cost in ADMIN_COSTS
    )
    levels = '\n'.join(
        f'<li><h4>{name}</h4>{amount(price)}<p>{text}</p>{tech_button(url, label, name, price)}</li>'
        for name, price, text, url, label in TECH_LEVELS
    )
    first = tech_button(tech(500), 'Sponsor an admin', 'Sponsor an admin', '$500 a year')
    return f'''
<div class="ffc-sponsor-tech" id="centennial-tech-partners">
<h2>Centennial Tech Partners: Sponsor an Admin</h2>
<div class="ffc-sponsor-appeal">
<div>
<p class="ffc-sponsor-lead">4th Fest is run by volunteers. Our admins give their time for free. About ${ADMIN_TOTAL} a year gives one of them the tools to do the job.</p>
<p>Volunteer admins keep our website, email, volunteer sign-up and online giving running all year, so everything works on July 4. For our 100th year we are upgrading the technology behind the celebration, and Centennial Tech Partners make it possible.</p>
<table>
<caption>What one admin’s tools cost for a year</caption>
<tbody>
{rows}
</tbody>
<tfoot><tr><th scope="row">One admin, one year</th><td>${ADMIN_TOTAL}</td></tr></tfoot>
</table>
<p class="ffc-sponsor-small">Planned yearly costs, rounded to the dollar. Gifts are unrestricted, so 4th Fest can use them where they are needed most.</p>
</div>
<img src="../_site-assets/ffc/centennial-tech.webp" width="1200" height="1200" loading="lazy" alt="Illustration: fireworks drawn as a network above a laptop with website code, a phone with volunteer shifts and a check-in kiosk.">
</div>
<h3>What your yearly gift can do</h3>
<ul class="ffc-sponsor-scale">
<li><strong>$500</strong> equips one admin for a year.</li>
<li><strong>$1,000</strong> equips two.</li>
<li><strong>$2,500</strong> equips four, and starts on the upgrades every guest will notice.</li>
<li><strong>$5,000 and up</strong> moves the larger upgrades forward: volunteer scheduling, bookkeeping, phones, and on-site kiosks for tickets, giving and check-in.</li>
</ul>
<p>{first}</p>
<h3>Choose your tech level</h3>
<ul class="ffc-sponsor-techlevels">
{levels}
</ul>
<p class="ffc-sponsor-note">The form opens with your level’s amount filled in, and you can change it. In-kind technology is welcome too: event Wi-Fi, phones, tablets and kiosks, software licenses, bookkeeping help and IT services. Want to look under the hood first? <a href="{CODE}" target="_blank" rel="noopener">Our website’s code is public on GitHub</a>.</p>
</div>
'''


def opportunities_html():
    cards = '\n'.join(card_html(card) for card in OPPORTUNITIES)
    more = '\n'.join(f'<li><p>{text}</p>{button(url, label)}</li>' for url, label, text in MORE)
    return f'''
<div class="ffc-sponsor">
<h2 id="unique-opportunities">Unique Opportunities: Put Your Name on One Part of the Day</h2>
<p>Each one supports a single part of 4th Fest and says what you get.</p>
<ul class="ffc-sponsor-cards">
{cards}
</ul>
{tech_html()}
<h2 id="more-ways">More Ways to Support 4th Fest</h2>
<ul class="ffc-sponsor-more">
{more}
</ul>
</div>
'''


def add_popup(text):
    """Load the popup script, and use it for "Sponsor online" at the top."""
    script = '<script src="../_site-assets/ffc/zeffy-popup.js" defer></script>'
    if script not in text:
        text = text.replace('</head>', f'{script}\n</head>', 1)
    if 'data-zeffy-popup="Sponsor online"' not in text:
        text = text.replace(
            'data-ffc="sponsor-online"',
            'data-ffc="sponsor-online" data-zeffy-popup="Sponsor online" '
            'data-zeffy-note="Pick a recognition level or one part of the day."',
            1,
        )
    return text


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
    new = add_popup(new)
    if new != text:
        path.write_text(new, encoding='utf-8', newline='')
        print(f'updated {path}')
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1] if len(sys.argv) > 1 else 'public'))
