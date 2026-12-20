#!/usr/bin/env python3
"""Add the FFC head tags to every copied Squarespace page.

The copied pages in public/ are served as-is, so they never pass through
src/app/layout.tsx and miss the tags the layout adds to every Next.js page:
the Content-Security-Policy meta tag, the referrer policy, theme-color and the
web app manifest link. The post-deploy smoke check requires all four on the
home page.

Run from the repository root after relativize.py:

    python3 tools/squarespace-capture/add_head_meta.py public

The script is idempotent: a page that already carries the marker is skipped.
Keep CSP in step with src/app/layout.tsx. The only difference is frame-src,
which also allows the YouTube embed on the copied pages.
"""

import pathlib
import sys

MARKER = '<!-- ffc-head-meta -->'

CSP = '; '.join(
    [
        "default-src 'self'",
        "script-src 'self' 'unsafe-inline' https://www.googletagmanager.com "
        'https://www.google-analytics.com https://*.google-analytics.com '
        'https://connect.facebook.net https://www.clarity.ms https://*.clarity.ms '
        'https://zeffy-scripts.s3.ca-central-1.amazonaws.com',
        "style-src 'self' 'unsafe-inline'",
        "img-src 'self' data: blob: https:",
        "font-src 'self' data:",
        "connect-src 'self' https://www.googletagmanager.com "
        'https://www.google-analytics.com https://*.google-analytics.com '
        'https://stats.g.doubleclick.net https://connect.facebook.net '
        'https://www.facebook.com https://www.clarity.ms https://*.clarity.ms',
        'frame-src https://www.googletagmanager.com https://www.youtube.com '
        'https://www.youtube-nocookie.com https://www.zeffy.com',
        "media-src 'self' blob: https:",
        "object-src 'none'",
        "base-uri 'self'",
        "form-action 'self'",
        'upgrade-insecure-requests',
    ]
)

THEME_COLOR = '#ffffff'  # siteConfig.themeColor


def head_block(prefix: str) -> str:
    return (
        f'{MARKER}\n'
        f'<meta http-equiv="Content-Security-Policy" content="{CSP}">\n'
        '<meta name="referrer" content="strict-origin-when-cross-origin">\n'
        f'<meta name="theme-color" content="{THEME_COLOR}">\n'
        f'<link rel="manifest" href="{prefix}manifest.webmanifest">\n'
    )


def main(root: str) -> int:
    base = pathlib.Path(root)
    changed = 0
    for page in sorted(base.rglob('*.html')):
        text = page.read_text(encoding='utf-8')
        if MARKER in text:
            continue
        depth = len(page.relative_to(base).parts) - 1
        prefix = '../' * depth if depth else './'
        anchor = text.find('<meta charset="utf-8">')
        if anchor == -1:
            head = text.find('<head>')
            if head == -1:
                print(f'skip (no <head>): {page}', file=sys.stderr)
                continue
            insert_at = head + len('<head>')
            block = '\n' + head_block(prefix)
        else:
            insert_at = anchor + len('<meta charset="utf-8">')
            block = '\n' + head_block(prefix).rstrip('\n')
        page.write_text(text[:insert_at] + block + text[insert_at:], encoding='utf-8', newline='')
        changed += 1
    print(f'added head tags to {changed} page(s)')
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1] if len(sys.argv) > 1 else 'public'))
