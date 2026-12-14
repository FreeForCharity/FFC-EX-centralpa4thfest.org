"""Add rel="noopener" to links that open in a new tab.

Squarespace left target="_blank" on social, donate and partner links with
no rel attribute. "noopener" stops the opened page from reaching back into
this one. ("noreferrer" is left off on purpose so Give Lively and partners
still see where a visitor came from.) Idempotent; run from the repo root.
"""

import glob
import re


def fix(m):
    tag = m.group(0)
    if 'target="_blank"' not in tag or " rel=" in tag:
        return tag
    return tag[:2] + ' rel="noopener"' + tag[2:]


def main():
    changed = 0
    for f in glob.glob("public/**/index.html", recursive=True):
        html = open(f, encoding="utf-8").read()
        out = re.sub(r"<a\b[^>]*>", fix, html)
        if out != html:
            open(f, "w", encoding="utf-8").write(out)
            changed += 1
    print(f"outbound_links: updated {changed} files")


if __name__ == "__main__":
    main()
