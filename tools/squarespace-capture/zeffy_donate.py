#!/usr/bin/env python3
"""Point every Donate link on the copied pages at the 4th Fest Zeffy form.

Zeffy's "button" embed has two parts: a `zeffy-form-link` attribute on the
button, and Zeffy's script in the page head. The script opens the form in a
pop-up over the page when the button is clicked.

This script:

1. Replaces the Give Lively donation URL with the Zeffy form's own page, so a
   Donate link still works if Zeffy's script is blocked or fails to load.
2. Adds the `zeffy-form-link` attribute to each of those links.
3. Adds Zeffy's script and `_site-assets/ffc/zeffy-donate.js` to the head of
   every page that has a Donate link. The helper stops the link from also
   opening the form page in a new tab once Zeffy's pop-up is ready.
4. Allows Zeffy in the page's Content-Security-Policy (script-src for the
   script, frame-src for the form). Keep CSP in step with add_head_meta.py,
   src/app/layout.tsx and public/_headers.

Run from the repository root:

    python3 tools/squarespace-capture/zeffy_donate.py public

The script is idempotent.
"""

import pathlib
import re
import sys

OLD_URL_RE = re.compile(
    r'https://secure\.givelively\.org/donate/central-pennsylvania-july-4th-inc[^"\']*'
)
ZEFFY_PAGE = 'https://www.zeffy.com/en-US/donation-form/donate-to-make-4th-fest-happen'
ZEFFY_EMBED = 'https://www.zeffy.com/embed/donation-form/donate-to-make-4th-fest-happen?modal=true'
ZEFFY_SCRIPT_HOST = 'https://zeffy-scripts.s3.ca-central-1.amazonaws.com'
ZEFFY_SCRIPT = f'{ZEFFY_SCRIPT_HOST}/embed-form-script.min.js'
MARKER = '<!-- ffc-zeffy -->'

ANCHOR_RE = re.compile(r'<a\b[^>]*href="' + re.escape(ZEFFY_PAGE) + r'"[^>]*>')


def add_attr(match: re.Match) -> str:
    tag = match.group(0)
    if 'zeffy-form-link=' in tag:
        return tag
    return tag[:-1] + f' zeffy-form-link="{ZEFFY_EMBED}">'


def update_csp(text: str) -> str:
    def fix(m: re.Match) -> str:
        csp = m.group(1)
        if ZEFFY_SCRIPT_HOST not in csp:
            csp = re.sub(r"(script-src [^;]*)", r'\1 ' + ZEFFY_SCRIPT_HOST, csp, count=1)
        if 'frame-src' in csp and 'https://www.zeffy.com' not in csp:
            csp = re.sub(r'(frame-src [^;]*)', r'\1 https://www.zeffy.com', csp, count=1)
        return m.group(0).replace(m.group(1), csp)

    return re.sub(r'<meta http-equiv="Content-Security-Policy" content="([^"]*)">', fix, text)


def main(root: str) -> int:
    base = pathlib.Path(root)
    changed = 0
    for page in sorted(base.rglob('*.html')):
        original = page.read_text(encoding='utf-8')
        text = OLD_URL_RE.sub(ZEFFY_PAGE, original)
        text = ANCHOR_RE.sub(add_attr, text)
        text = update_csp(text)
        if 'zeffy-form-link=' in text and MARKER not in text:
            depth = len(page.relative_to(base).parts) - 1
            prefix = '../' * depth if depth else './'
            block = (
                f'\n{MARKER}\n'
                f'<script src="{ZEFFY_SCRIPT}"></script>\n'
                f'<script src="{prefix}_site-assets/ffc/zeffy-donate.js"></script>'
            )
            head_end = text.find('</head>')
            if head_end == -1:
                print(f'skip (no </head>): {page}', file=sys.stderr)
                continue
            text = text[:head_end] + block + '\n' + text[head_end:]
        if text != original:
            page.write_text(text, encoding='utf-8', newline='')
            changed += 1
    print(f'updated {changed} page(s)')
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1] if len(sys.argv) > 1 else 'public'))
