#!/usr/bin/env python3
"""Make og:image / twitter:image absolute on the copied pages.

The capture made every URL relative so the copy works under the GitHub Pages
base path. Social sites (Facebook, X, LinkedIn, iMessage) ignore a relative
og:image, so link previews showed no picture. The copied pages' canonical and
og:url already name https://www.centralpa4thfest.org/, so the images use that
origin too; they resolve once the domain points at this site (#28).

Idempotent. Run from the repo root:  python3 tools/squarespace-capture/absolute_social_images.py
"""
import pathlib
import posixpath
import re

ORIGIN = "https://www.centralpa4thfest.org"
PUBLIC = pathlib.Path("public")
TAG = re.compile(
    r'(<meta\b[^>]*(?:property|name)="(?:og:image(?::secure_url)?|twitter:image)"[^>]*content=")([^"]+)(")'
)


def fix(page: pathlib.Path) -> bool:
    html = page.read_text(encoding="utf-8")
    folder = page.parent.relative_to(PUBLIC).as_posix()
    folder = "" if folder == "." else folder

    def repl(m):
        url = m.group(2)
        if re.match(r"^[a-z][a-z0-9+.-]*:", url, re.I) or url.startswith("//"):
            return m.group(0)
        path = posixpath.normpath(posixpath.join("/", folder, url))
        return m.group(1) + ORIGIN + path + m.group(3)

    new = TAG.sub(repl, html)
    if new != html:
        page.write_text(new, encoding="utf-8")
        return True
    return False


if __name__ == "__main__":
    changed = [str(p) for p in sorted(PUBLIC.rglob("*.html")) if fix(p)]
    print(f"absolute social images: {len(changed)} page(s) changed")
