#!/usr/bin/env python3
"""Fixes from the pre-cutover review rounds (Dec 2026) on the copied pages.

- Removes Squarespace's editor-only "needs a storage option" warning. CSS hid
  it from visitors, but it was still in the page for search engines.
- Firecracker 4K: the age group read "19, 29"; it is 19-29.
- Board page: "SCOTT LYKENS" in the same letter case as everyone else.
- Fireworks: "$125000- $140000" with separators, as on the Zeffy pages.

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
    'firecracker-4k': [('15-18, 19, 29, 30-39', '15-18, 19-29, 30-39')],
    'board-committees': [('SCOTT LYKENS', 'Scott Lykens')],
    'fireworks': [('$125000- $140000', '$125,000 to $140,000')],
}


def main(root):
    base = pathlib.Path(root)
    for page in sorted(base.rglob('index.html')):
        text = page.read_text(encoding='utf-8')
        new = BLOCK_STATUS.sub('', text)
        for old, fixed in REPLACEMENTS.get(page.parent.relative_to(base).as_posix(), []):
            new = new.replace(old, fixed)
        if new != text:
            page.write_text(new, encoding='utf-8', newline='')
            print(f'updated {page}')


if __name__ == '__main__':
    main(sys.argv[1] if len(sys.argv) > 1 else 'public')
