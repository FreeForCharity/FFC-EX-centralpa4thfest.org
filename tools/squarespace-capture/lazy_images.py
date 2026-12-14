"""Load below-the-fold images only when they are about to scroll into view.

The copied pages load every image up front: the Photos page alone pulled
about 42 MB on first load. This adds loading="lazy" and decoding="async" to
each <img>, except the header logos, images already marked
fetchpriority="high", and the first image in the page body (the hero, which
is usually the largest thing on screen). Idempotent; run from the repo root.
"""

import glob
import re


def main():
    changed = 0
    for f in glob.glob("public/**/index.html", recursive=True):
        html = open(f, encoding="utf-8").read()
        if "<!-- ffc-redirect -->" in html:
            continue
        seen_hero = False

        def fix(m):
            nonlocal seen_hero
            tag = m.group(0)
            if "nbf-header" in tag or 'fetchpriority="high"' in tag:
                return tag
            if not seen_hero:
                seen_hero = True
                return tag
            if "loading=" in tag:
                return tag
            extra = ' loading="lazy"'
            if "decoding=" not in tag:
                extra += ' decoding="async"'
            return tag[:4] + extra + tag[4:]

        out = re.sub(r"<img\b[^>]*>", fix, html)
        if out != html:
            open(f, "w", encoding="utf-8").write(out)
            changed += 1
    print(f"lazy_images: updated {changed} files")


if __name__ == "__main__":
    main()
