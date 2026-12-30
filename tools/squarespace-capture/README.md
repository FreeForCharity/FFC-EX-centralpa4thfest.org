# Squarespace capture

These scripts made the copy of the Squarespace site in `public/`. The FFC site
copier (workflow 702) only handles WordPress, so the Squarespace site was copied
from the rendered pages instead.

1. `capture.mjs` opens each page in Chromium, scrolls it so lazy images load,
   saves every image, stylesheet and font it used under `public/_site-assets/`,
   and writes the rendered page with Squarespace's scripts removed.
2. `postprocess.py` replaces the Adobe Fonts (Typekit) faces, which are licensed
   to Squarespace and may not be self-hosted, with free look-alikes (Figtree for
   Proxima Nova, Source Sans 3 for Adelle Sans). It also saves any remaining
   Squarespace font or image the pages reference and deletes captured files
   nothing uses.
3. `relativize.py` makes every link relative, so the copy works both at the
   GitHub Pages project path and at the domain root.

`public/_site-assets/ffc/` holds two small files FFC added: a stylesheet that
shows elements Squarespace's scripts would have faded in and hides the member
login and cart, and a script that runs the phone menu.

To capture again, from the repository root (Playwright needed):

```bash
REDIRECTS='{"/about-2":"/board-committees/","/new-dropdown":"/sponsorship/","/volunteer-2":"/volunteer-opportunities/","/events":"/firecracker-4k/"}' \
  node tools/squarespace-capture/capture.mjs https://www.centralpa4thfest.org /tmp/snap / /home /visitors \
  /board-committees /proud-american-fund /2026-sponsorship-packages /privacy-policy-2024 \
  /volunteer-opportunities /fireworks /-gallery /firecracker-car-show /volunteer-sign-up \
  /parade /firecracker-4k /sponsorship /celebrations
```

Then integrate `/tmp/snap` with FFC-Cloudflare-Automation's
`scripts/integrate-clone-into-nextjs.mjs` and run `postprocess.py public` and
`relativize.py public`. A few small edits were then made to every copied page:
the two `ffc/` files were linked in, leftover reCAPTCHA frames were removed,
cart links were pointed at `#`, and `xlink:href` on SVG icons became `href`.

After the copy was merged, these scripts were run, in this order:

- `review_fixes.py` holds the text fixes from the pre-cutover review rounds. It can run at any point.
- `structured_data.py` adds schema.org JSON-LD: the charity (NGO) and site on every copied page, and the July 4, 2027 event on the home page (#130). Add a start time there once the schedule is set.
- `site_redirects.py` turns the old Squarespace addresses (/home, /visitors,
  /volunteer-2, /about-2, /new-dropdown, /2026-sponsorship-packages,
  /privacy-policy-2024, /-gallery, /cart) into redirect pages and renames the
  gallery to /photos.
- `add_contact_page.py` adds /contact, built from the Celebrations page.
- `site_menu.py` rebuilds the menu on every page. Run `zeffy_donate.py` after it, or the Donate link in the menu loses its pop-up.
- `section_pages.py` makes /events and /about, the pages behind those menu words. They copy the Contact page's header and footer, so run it last.
- `add_head_meta.py` adds the CSP, referrer, theme-color and manifest tags
  that `layout.tsx` gives the Next.js pages.
- `zeffy_donate.py` points every Donate link at the 4th Fest Zeffy form, adds
  Zeffy's pop-up attribute and script, and allows Zeffy in each page's CSP.
- `live_review.py` holds the fixes from the reviews after the site went live. Run it last: it moves the Donate links from Zeffy's pop-up to our own window and gives the gallery smaller pictures.
