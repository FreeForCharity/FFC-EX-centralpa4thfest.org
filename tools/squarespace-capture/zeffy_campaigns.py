#!/usr/bin/env python3
"""Link the published 4th Fest Zeffy campaigns from the pages people look at
for them (#124).

- Car show: the 2027 details and a "Register your car" button replace the
  "plans are developing" line; the parade FAQ points at the Parade page
  instead of a sign-up sheet that never existed (#67).
- Home: "VIP Viewing" in the hero list opens the VIP ticket page (#66).
- Fireworks: "Buy VIP viewing seats" and "Start a 100 for 100 fundraiser".
- Sponsorship: "Sponsor online" next to "Email Us".
- Celebrations: "Reserve a vendor or food booth" and "Bid in the
  Centennial auction".

The menu links (VIP Viewing Tickets, Become a Member, Shop) are in
site_menu.py.

Run from the repository root:

    python3 tools/squarespace-capture/zeffy_campaigns.py public

Running it again changes nothing.
"""

import pathlib
import sys

ZEFFY = 'https://www.zeffy.com/en-US/'
CAR_SHOW = ZEFFY + 'ticketing/2027-centennial-cruise-in-car-show'
VIP = ZEFFY + 'ticketing/centennial-vip-fireworks-viewing-july-4--2027'
SPONSOR = ZEFFY + 'ticketing/sponsor-the-2027-centennial-4th-fest'
P2P = ZEFFY + 'peer-to-peer/100-for-100-light-up-the-centennial'
VENDOR = ZEFFY + 'ticketing/2027-vendor-and-food-booths'
AUCTION = ZEFFY + 'ticketing/centennial-online-auction'

BTN_CLASS = 'sqs-block-button-element--medium sqs-button-element--primary sqs-block-button-element'


def button(url, label, key, style='margin-top: 1.2em;'):
    return (
        f'<p style="{style}"><a href="{url}" target="_blank" rel="noopener" '
        f'class="{BTN_CLASS}" data-ffc="{key}">{label}</a></p>'
    )


def buttons(items, key):
    links = ' '.join(
        f'<a href="{url}" target="_blank" rel="noopener" class="{BTN_CLASS}" '
        f'data-ffc="{k}" style="margin: 0.4em 0.3em;">{label}</a>'
        for url, label, k in items
    )
    return f'<p style="margin-top: 1.4em; text-align: center;" data-ffc="{key}">{links}</p>'


def edit(path, fn):
    text = path.read_text(encoding='utf-8')
    new = fn(text)
    if new != text:
        path.write_text(new, encoding='utf-8', newline='')
        print(f'updated {path}')


def need(text, old, page):
    if old not in text:
        raise SystemExit(f'{page}: expected text not found: {old[:60]}')


def fix_car_show(text):
    if 'data-ffc="register-car"' in text:
        return text
    old = (
        'We are planning a cruise-in car show for 2027! Plans are currently developing, '
        'and we will update this page periodically as they are finalized.'
    )
    need(text, old, 'car show')
    new = (
        'Join us for the 2027 Centennial Cruise-in Car Show on July 4 at Medlar Field, '
        'from 4 to 8 PM. Registration is $20 per vehicle and supports the fireworks.'
    )
    text = text.replace(old, new, 1)
    end = text.find('</p>', text.find(new)) + len('</p>')
    text = text[:end] + button(CAR_SHOW, 'Register your car', 'register-car') + text[end:]
    faq = 'simply register on our sign up sheet if you would like.'
    if faq in text:
        text = text.replace(
            faq,
            'see our <a href="../parade/" style="text-decoration: underline;">Parade page</a> '
            'to sign up if you would like.',
            1,
        )
    return text


def fix_home(text):
    old = '<a href="./sponsorship/" style="color: inherit; text-decoration: underline; text-underline-offset: 0.15em;">VIP Viewing</a>'
    if old not in text:
        return text
    return text.replace(
        old,
        f'<a href="{VIP}" target="_blank" rel="noopener" style="color: inherit; text-decoration: underline; '
        'text-underline-offset: 0.15em;">VIP Viewing</a>',
        1,
    )


def fix_fireworks(text):
    if 'data-ffc="fireworks-zeffy"' in text:
        return text
    old = 'sound and light show like no other in Pennsylvania. </p>'
    need(text, old, 'fireworks')
    row = buttons(
        [(VIP, 'Buy VIP viewing seats', 'buy-vip'), (P2P, 'Start a 100 for 100 fundraiser', 'start-p2p')],
        'fireworks-zeffy',
    )
    return text.replace(old, old + row, 1)


def fix_sponsorship(text):
    if 'data-ffc="sponsor-online"' in text:
        return text
    old = 'data-sqsp-button="" data-initialized="true">\n    Email Us\n  </a>'
    need(text, old, 'sponsorship')
    link = (
        f' <a href="{SPONSOR}" target="_blank" rel="noopener" class="{BTN_CLASS}" '
        'data-ffc="sponsor-online" style="margin-left: 0.6em;">Sponsor online</a>'
    )
    return text.replace(old, old + link, 1)


def fix_celebrations(text):
    if 'data-ffc="celebrations-zeffy"' in text:
        return text
    marker = 'settle in for the fireworks.'
    need(text, marker, 'celebrations')
    end = text.find('</p>', text.find(marker)) + len('</p>')
    row = buttons(
        [(VENDOR, 'Reserve a vendor or food booth', 'vendor-booth'), (AUCTION, 'Bid in the Centennial auction', 'auction')],
        'celebrations-zeffy',
    )
    return text[:end] + row + text[end:]


def main(root):
    base = pathlib.Path(root)
    edit(base / 'firecracker-car-show' / 'index.html', fix_car_show)
    edit(base / 'index.html', fix_home)
    edit(base / 'fireworks' / 'index.html', fix_fireworks)
    edit(base / 'sponsorship' / 'index.html', fix_sponsorship)
    edit(base / 'celebrations' / 'index.html', fix_celebrations)
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1] if len(sys.argv) > 1 else 'public'))
