#!/usr/bin/env python3
"""Create /contact on the static copy (issue #23).

The live Squarespace site links to /contact from several pages, but the
address is a 404. This makes public/contact/index.html from the copied
Celebrations page, keeping its header, menu and footer and replacing the page
body with contact details.

Run from the repository root, then run add_head_meta.py:

    python3 tools/squarespace-capture/add_contact_page.py public
"""

import pathlib
import re
import sys

EMAIL = 'info@centralpa4thfest.org'

BODY = f'''
<style>
  .ffc-contact {{ padding: 190px 0 6vw; }}
  .ffc-contact li a {{ text-decoration: underline; }}
  @media (max-width: 767px) {{ .ffc-contact {{ padding-top: 120px; }} }}
</style>
<section class="page-section ffc-contact" data-section-theme="white">
  <div class="content-wrapper" style="max-width: 760px; margin: 0 auto; padding: 0 6vw;">
    <div class="content">
      <div class="sqs-html-content">
        <h1 style="white-space: pre-wrap;">Contact us</h1>
        <p class="sqsrte-large">Questions about the 4th Fest? Email the team that can answer and a volunteer will get back to you.</p>
        <ul class="ffc-contact-teams">
          <li>Sponsorship and donations: <a href="mailto:sponsors@centralpa4thfest.org">sponsors@centralpa4thfest.org</a></li>
          <li>Volunteering: <a href="mailto:volunteer@centralpa4thfest.org">volunteer@centralpa4thfest.org</a></li>
          <li>Firecracker 4K: <a href="mailto:4k@centralpa4thfest.org">4k@centralpa4thfest.org</a></li>
          <li>Community Parade: <a href="mailto:parade@centralpa4thfest.org">parade@centralpa4thfest.org</a></li>
          <li>Car show: <a href="mailto:carshow@centralpa4thfest.org">carshow@centralpa4thfest.org</a></li>
          <li>Media and photos: <a href="mailto:communications@centralpa4thfest.org">communications@centralpa4thfest.org</a></li>
          <li>Anything else: <a href="mailto:{EMAIL}">{EMAIL}</a></li>
        </ul>
        <h3>Get involved</h3>
        <ul>
          <li><a href="../volunteer-opportunities/">Volunteer opportunities</a></li>
          <li><a href="../sponsorship/">Sponsorship packages</a></li>
          <li><a href="https://secure.givelively.org/donate/central-pennsylvania-july-4th-inc">Donate (Give Lively)</a></li>
        </ul>
        <h3>Follow us</h3>
        <ul>
          <li><a href="https://www.facebook.com/CentralPA4thFest">Facebook</a></li>
          <li><a href="https://www.instagram.com/centralpa4thfest">Instagram</a></li>
          <li><a href="https://x.com/4thfest">X (Twitter)</a></li>
        </ul>
      </div>
    </div>
  </div>
</section>
'''


def main(root: str) -> int:
    base = pathlib.Path(root)
    target = base / 'contact' / 'index.html'
    if target.exists():
        print('contact page already exists')
        return 0
    src = (base / 'celebrations' / 'index.html').read_text(encoding='utf-8')
    start = src.find('<article class="page-regions"')
    start = src.find('>', start) + 1
    end = src.find('</article>', start)
    if start <= 0 or end == -1:
        print('could not find the page body in celebrations', file=sys.stderr)
        return 1
    page = src[:start] + BODY + src[end:]
    page = page.replace(
        '<title>Firecracker Car Show — Central PA 4th Fest</title>',
        '<title>Contact — Central PA 4th Fest</title>',
    )
    page = re.sub(r'<title>[^<]*</title>', '<title>Contact — Central PA 4th Fest</title>', page, count=1)
    page = re.sub(
        r'(<meta (?:property="og:title"|itemprop="name"|name="twitter:title") content=")[^"]*(")',
        r'\1Contact — Central PA 4th Fest\2',
        page,
    )
    page = re.sub(r'(https://www\.centralpa4thfest\.org)/celebrations', r'\1/contact', page)
    # The copied newsletter form must not POST to GitHub Pages (405).
    page = page.replace(' method="POST" novalidate="">', ' novalidate="">')
    target.parent.mkdir(exist_ok=True)
    target.write_text(page, encoding='utf-8', newline='')
    print(f'wrote {target}')
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1] if len(sys.argv) > 1 else 'public'))
