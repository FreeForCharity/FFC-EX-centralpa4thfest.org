# Switching centralpa4thfest.org to this site

Checked against public DNS on December 23, 2026. Nothing here has been run yet. It is the
site-specific version of the FFC cutover checklist (`.claude/skills/ffc-cutover/SKILL.md` in
FFC-Cloudflare-Automation). Tracked in #28.

## Where things stand

- The domain's DNS is already in the FFC Cloudflare account (`ns1` and `ns2.freeforcharity.org`), so
  every step below is done there and on GitHub. Nothing changes at Squarespace.
- Records keep for 5 minutes, so a change, or a way back, reaches visitors quickly.
- The naked domain becomes the main address, and `www` forwards to it. Today it is the other way
  round.

## Records to change

| Name      | Type  | Today (Squarespace)                                            | After (GitHub Pages)                                               |
| --------- | ----- | -------------------------------------------------------------- | ------------------------------------------------------------------ |
| `@`       | A     | 198.185.159.144, 198.185.159.145, 198.49.23.144, 198.49.23.145 | 185.199.108.153, 185.199.109.153, 185.199.110.153, 185.199.111.153 |
| `www`     | CNAME | `ext-sq.squarespace.com`                                       | `freeforcharity.github.io`                                         |
| `staging` | CNAME | `freeforcharity.github.io`                                     | removed, because no repository holds that name after the switch    |

All of them are "DNS only" (grey cloud), never proxied, or GitHub can't issue the certificate.

## Records that must stay exactly as they are

- **Mail:** the five Google MX records, SPF (`v=spf1 include:_spf.google.com ~all`), DKIM
  (`google._domainkey`) and DMARC (`_dmarc`).
- **Zeffy's sending records** (SendGrid).
- **Proofs of ownership:** three `google-site-verification` TXT records and one
  `anthropic-domain-verification` TXT record.

There is no AAAA, CAA or DS record today, and none is needed.

## Before the day

1. Zeffy takes payments (#174). The new site sends every donation, ticket and registration there, and
   on December 23 its pages still said the campaign isn't ready to accept payments. The current site
   uses Give Lively, so donations would stop at the switch.
2. Someone reads info@centralpa4thfest.org, or it forwards to a person. The contact page, the policy
   pages and `security.txt` give that address.
3. Save the zone with workflow 109 and full pictures of the live pages.
4. Take a second Squarespace backup of anything new since December 19 (#134).

## The switch

The site can show a security warning until GitHub issues the certificate, from a few minutes to
about an hour. Pick a quiet time. Clarke is needed for two approvals a few minutes apart.

1. Merge the pull request that adds this file. It sets `public/CNAME`, the site address, canonical
   links, sitemap and both `security.txt` files to the naked domain. Wait for "Deploy to GitHub
   Pages" to finish.
2. In Cloudflare, delete three of the four Squarespace A records: 198.185.159.145, 198.49.23.144 and
   198.49.23.145. The old site stays up on the fourth. Workflow 120 removes only one old address and
   refuses to start while others would stay beside GitHub's.
3. In Cloudflare, delete the `staging` CNAME.
4. Start workflow 120 in FFC-Cloudflare-Automation:

   ```bash
   gh workflow run 120-bulk-cutover-to-github-pages.yml -f domains=centralpa4thfest.org \
     -f purpose="first go-live" -f skip_cname=true -f legacy_apex_ip=198.185.159.144 -f dry_run=false
   ```

   Run it first without `dry_run=false` to see the plan.

5. Approve `cloudflare-prod-write`, then `github-prod` as soon as it appears. Between the two, the
   domain shows a GitHub 404.

## Check that it worked

- `https://centralpa4thfest.org/` shows this site with a valid certificate. `https://www.`,
  `http://` and `http://www.` all forward to it.
- Settings, Pages shows the domain with "Enforce HTTPS" on.
- The naked domain has exactly GitHub's four A records.
- Donate opens Zeffy's form with no notice about payments.
- A test email to and from a 4th Fest address arrives.
- `/2026-sponsorship-packages`, `/-gallery` and `/dayof` still land on a page.
- Submit `https://centralpa4thfest.org/sitemap.xml` in Search Console (#131), and run the link check
  again (#117).

## The way back

This works as long as the Squarespace website plan is active. It renews April 26, 2027.

1. In Cloudflare, delete GitHub's four A records and add the four Squarespace ones from the table.
2. Point `www` back at `ext-sq.squarespace.com`.

Visitors are back on the old site within about 5 minutes. Mail is not involved either way.

Keep Squarespace for at least two weeks after a clean switch, then Derek, who owns the account, can
cancel the website plan (#40). Keep the domain registration there until it is transferred (#26).
