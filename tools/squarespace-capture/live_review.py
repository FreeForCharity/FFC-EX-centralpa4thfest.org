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
    # The home page. About gets the same sentence from section_pages.py.
    '.': [('100% of funding comes from grants,', '100% of funding comes from donations, grants,')],
    'firecracker-car-show': [
        ('2000’s and up', '2000s and up'),
        ('1980’s-1990’s', '1980s-1990s'),
        ('1960’s-1970’s', '1960s-1970s'),
        ('1940’s - 1950’s', '1940s-1950s'),
        ('1930’s and older', '1930s and older'),
    ],
    'proud-american-fund': [('State College, PA. 16804', 'State College, PA 16804')],
    'fireworks': [
        ('choreographed to simulcast the show on <a', 'choreographed to music that is simulcast on <a'),
    ],
    'photos': [
        ('Yachtly Crew', 'Yachtley Crew'),
        ('alt="Fireworks over the stadium"', 'alt="Multicolored fireworks in the night sky"'),
        ('alt="2024 Fireworks"', 'alt="Two large red and white fireworks bursting in the night sky"'),
        ('alt="2024 Events"', 'alt="A State College police officer helping children make buttons at a table"'),
        ('alt="2024 Firecracker 4K"', 'alt="Volunteers in 4K shirts behind the race day registration tables"'),
    ],
    'board-committees': [('Board, Member At Large', 'Board Member, At Large')],
    'volunteer-opportunities': [
        ('<u>Available volunteer opportunities</u>', 'Available volunteer opportunities')
    ],
}


# Choices 4th Fest settled on Dec 31, 2026 (issue 222). Events and About get theirs in section_pages.py.
VENUE = "Medlar Field at Penn State's University Park campus"
CAR_SHOW = 'Car Show — Central PA 4th Fest'
CHOICES = {
    '.': [
        (
            'we are eager to share that in 2027, we prepare to honor 100 years of community-organized fireworks '
            'and festivities in Happy Valley; a tradition carried forward since 1927 by civic groups like the '
            'Alpha Fire Company and Sunrise Kiwanis Club, followed by The Great American 4th of July and today, '
            'the Central PA 4th Fest.',
            'we are eager to share that in 2027 we honor 100 years of community-organized fireworks and '
            'festivities in Happy Valley. Civic groups like the Alpha Fire Company and Sunrise Kiwanis Club have '
            'carried the tradition forward since 1927, followed by The Great American 4th of July and, today, '
            'the Central PA 4th Fest.',
        ),
        (
            '>July 4, 2027</h1><p class="sqsrte-large preFade',
            f'>July 4, 2027</h1><p class="sqsrte-large" data-ffc="venue" style="text-align: center;">{VENUE}</p>'
            '<p class="sqsrte-large preFade',
        ),
    ],
    'fireworks': [
        (
            'data-sqsp-text-block-content=""><p class="preFade fadeIn" style="white-space: pre-wrap; '
            'transition-timing-function: ease; transition-duration: 0.9s; transition-delay: 0.365217s;">For decades',
            f'data-sqsp-text-block-content=""><p data-ffc="venue"><strong>July 4, 2027 • {VENUE}</strong></p>'
            '<p class="preFade fadeIn" style="white-space: pre-wrap; '
            'transition-timing-function: ease; transition-duration: 0.9s; transition-delay: 0.365217s;">For decades',
        ),
    ],
    # The date and place of 4th Fest. Freedom Rising sets the parade's own route and time.
    'parade': [
        (
            'hosted by Freedom Rising. </p>',
            f'hosted by Freedom Rising.</p><p data-ffc="venue">Central PA 4th Fest is on July 4, 2027, around {VENUE}.</p>',
        ),
        # The button starts under the text on tablets, where the longer text used to reach it.
        ('grid-area: 6/16/8/22;', 'grid-area: 7/16/9/22;'),
    ],
    'photos': [
        (
            'Sam Knutson, K. Reilly and Carolyn M. Todd-Larson for',
            'Sam Knutson, K. Reilly, Carolyn M. Todd-Larson, James Valent, John Larson, Lisa Cirincione and '
            'Chris Taschner for',
        ),
    ],
    'firecracker-car-show': [(f'Firecracker {CAR_SHOW}', f'Cruise-in {CAR_SHOW}')],
    'board-committees': [('Board Member, Firecracker Car Show', 'Board Member, Cruise-in Car Show')],
}


def donate_popup(text):
    """Donate opens in our own window, which has a Close button (issue 195)."""
    text = ZEFFY_LINK.sub(DONATE_ATTRS, text)
    text = text.replace(ZEFFY_SCRIPT + '\n', '').replace(ZEFFY_SCRIPT_HOST, '')
    if POPUP in text:
        return HELPER.sub('', text)
    return HELPER.sub(r'<script src="\1_site-assets/ffc/zeffy-popup.js" defer></script>', text)


def small_gallery(text, page, pattern=GALLERY_IMG):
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

    return pattern.sub(fix, text)


BLANK = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw=='
REEL = re.compile(r'<div[^>]*class="gallery-reel-list".*?(?=class="gallery-reel-controls|class="gallery-reel-list"|</section>)', re.S)


def park_gallery(text):
    """Only the photos beside the first one load with the page; the script fetches the rest."""

    def reel(match):
        block = match.group(0)
        tags = GALLERY_IMG.findall(block)
        for i, tag in enumerate(tags):
            if i < 3 or i >= len(tags) - 2 or 'data-ffc-src' in tag:
                continue
            block = block.replace(tag, re.sub(r' src="([^"]+)"', rf' src="{BLANK}" data-ffc-src="\1"', tag), 1)
        return block

    return REEL.sub(reel, text)


CARD_IMG = re.compile(r'<img\b[^>]*(?:width="750" height="500"|class="ffc-vol__photo"|Carolyn_Todd-Larson_Volunteer-3e9f172f29)[^>]*>')
BANNERS = {
    '.': 'Kevin-Reilly-4thFest2023_Fireworks-f86bc20a6a',
    'photos': 'Kevin_Reilly_4thFest2023_Fireworks2-c193c7c082',
    'sponsorship': 'Kevin_Reilly_4thFest2023_Fireworks2-2be0283c31',
}


def lighter_banner(text, base, picture):
    """A page's top picture, same size, about a third lighter."""
    small = base / f'_site-assets/images.squarespace-cdn.com/{picture}-q75.webp'
    if f'{picture}.webp' in text and not small.exists():
        from PIL import Image

        with Image.open(small.with_name(f'{picture}.webp')) as original:
            original.convert('RGB').save(small, quality=75, method=6)
    return text.replace(f'{picture}.webp', f'{picture}-q75.webp')


HOLD = (
    '<!-- ffc-hold-paint --><link rel="preload" as="script" href="../_site-assets/ffc/squarespace-static.js" '
    'media="(max-width: 767px)"><link rel="expect" href="#ffc-laid-out" blocking="render" '
    'media="(max-width: 767px)">\n'
)
READY = '<i id="ffc-laid-out" hidden></i>'
STATIC_JS = re.compile(r'<script[^>]*squarespace-static\.js[^>]*></script>')


def hold_paint(text):
    """On phones, wait for the script that stacks the blocks before the first paint (issue 215)."""
    if 'ffc-hold-paint' in text:
        return text
    text = STATIC_JS.sub(lambda m: m.group(0) + READY, text, count=1)
    return text.replace('</head>', HOLD + '</head>', 1)


STUB_LINK = re.compile(r'(<link rel="canonical" href="((?!https:)[^"]*)">\n)(?!<script>)(?=</head>)')


def keep_query(text):
    """Campaign tags on old flyers and QR codes travel along (issue 212)."""
    if '<!-- ffc-redirect -->' not in text:
        return text
    return STUB_LINK.sub(
        r'\1<script>location.replace("\2" + location.search + location.hash)</script>\n', text
    )


EMAIL_BOX = re.compile(
    r'<div class="newsletter-form-fields-wrapper form-fields".*?</div>\s*</div>\s*(?=<div data-animation-role="button")', re.S
)


def one_sign_up_button(text):
    """Zeffy asks for the email address, so the newsletter boxes only need their button (issue 222)."""
    return EMAIL_BOX.sub('', text)


def main(root):
    base = pathlib.Path(root)
    for page in sorted(base.rglob('*.html')):
        text = page.read_text(encoding='utf-8')
        name = page.parent.relative_to(base).as_posix()
        new = donate_popup(text)
        for old, fixed in REPLACEMENTS.get(name, []) + CHOICES.get(name, []):
            new = new.replace(old, fixed)
        if name == 'photos':
            new = park_gallery(small_gallery(new, page))
        if name in ('events', 'volunteer-sign-up', 'volunteer-opportunities'):
            new = small_gallery(new, page, CARD_IMG)
        if name == 'sponsorship':
            new = re.sub(
                r'<input[^>]*autocomplete="(?:false|organization)"[^>]*>',
                lambda m: re.sub(
                    r'autocomplete="[^"]*"',
                    'autocomplete="email"' if 'type="email"' in m.group(0) else 'autocomplete="organization"',
                    m.group(0),
                ),
                new,
            )
        if name in BANNERS:
            new = lighter_banner(new, base, BANNERS[name])
        if name in ('photos', 'fireworks'):
            new = hold_paint(new)
        new = one_sign_up_button(keep_query(new))
        if new != text:
            page.write_text(new, encoding='utf-8', newline='')
            print(f'updated {page}')


if __name__ == '__main__':
    main(sys.argv[1] if len(sys.argv) > 1 else 'public')
