#!/usr/bin/env python3
"""Accessibility fixes found by an axe-core review of every page (round 2).

- Names each menu landmark (desktop, compact header, phone menu, social icons)
  so a screen reader can tell them apart.
- The FFC strip under the Squarespace footer was a second <footer>; a page
  should have one footer landmark, so the strip becomes a named region instead.

Colour contrast is fixed in public/_site-assets/ffc/squarespace-static.css.
Idempotent. Run from the repo root.
"""
import pathlib
import re

PUBLIC = pathlib.Path("public")
NAV_LABELS = [
    ('<nav class="header-nav-list">', "Main menu"),
    ('<nav class="header-nav-list">', "Main menu"),
    ('<nav class="header-menu-nav-list">', "Phone menu"),
    ('<nav class="sqs-svg-icon--list">', "Social media"),
]


def label_navs(html: str) -> str:
    # The desktop and compact headers each hold a header-nav-list; only one
    # is ever shown, so they share a name.
    for tag, label in NAV_LABELS:
        html = html.replace(tag, tag[:-1] + f' aria-label="{label}">', 1)
    return html


def footer_strip_to_div(html: str) -> str:
    m = re.search(r'<footer id="ffc-standard-footer"', html)
    if not m:
        return html
    depth, i = 0, m.start()
    for t in re.finditer(r"<(/?)footer\b[^>]*>", html[m.start():]):
        depth += -1 if t.group(1) else 1
        if depth == 0:
            end = m.start() + t.start()
            close_len = len(t.group(0))
            html = html[:end] + "</div>" + html[end + close_len:]
            break
    return (
        html[:i]
        + '<div id="ffc-standard-footer" role="region" aria-label="Site credits and policies"'
        + html[i + len('<footer id="ffc-standard-footer"'):]
    )


def main():
    n = 0
    for page in sorted(PUBLIC.rglob("*.html")):
        html = page.read_text(encoding="utf-8")
        if "<!-- ffc-redirect -->" in html:
            continue
        new = footer_strip_to_div(label_navs(html))
        if new != html:
            page.write_text(new, encoding="utf-8")
            n += 1
    print(f"a11y fixes: {n} page(s) changed")


if __name__ == "__main__":
    main()
