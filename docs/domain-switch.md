# Switching centralpa4thfest.org to this site

**Done on December 30, 2026.** The site is live at `https://centralpa4thfest.org/`. This page is kept
for "The way back" and as a record. Public checks that day:

- The naked domain has GitHub's four A records and a certificate valid to March 30, 2027. `http://`
  forwards to `https://`, and the `staging` record is gone.
- Mail records (MX, SPF, DKIM, DMARC) and the ownership TXT records are still in place.
- `www` differs from the plan below: it is a Cloudflare proxied redirect, not a CNAME to GitHub. It
  answers 302 and adds `from=www` to the address. A 301 without that addition is better for search
  engines.

Everything below is the plan as written on December 23, 2026, before the switch. "Today" in it means
that day. It is the site-specific version of the FFC cutover checklist (`.claude/skills/ffc-cutover/SKILL.md` in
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

1. Zeffy takes payments (#174). Zeffy confirmed the account on December 23, 2026, and the donation
   page reached the payment step that afternoon. The current site uses Give Lively, so make one
   small real gift through Zeffy, see it arrive, then refund it.
2. Each address on the new site reaches a person: info@, volunteer@, 4k@, parade@, sponsors@,
   carshow@ and communications@. Test each one from an address outside 4th Fest.
3. Save the zone with workflow 109 and full pictures of the live pages.
4. Take a second Squarespace backup of anything new since December 19 (#134).
5. In Zeffy, open both newsletter drafts ("100 years of fireworks: help us light up July 4, 2027"
   and "Help light up the Fourth every year"). Upload the main image to Zeffy and use Replace image,
   so it no longer loads from `staging.centralpa4thfest.org`. Point any staging link at the same
   page on centralpa4thfest.org, and send the newsletter only after the switch if that page is new.
   Save, reopen each draft and check the picture. Then tick the item in #136.

## The switch

Until GitHub issues the certificate, from a few minutes to about an hour, the site can show a
security warning. **Anyone who visited the old site in the last 180 days can't click past it.**
Squarespace tells browsers to refuse the site without a valid certificate, on both the naked domain
and `www`. Leave that Squarespace setting alone, because turning it off does not reliably clear it
from browsers.

Pick a quiet time with no email, post or press going out that day. Clarke is needed for two
approvals a few minutes apart, and should stay available for 90 minutes.

1. Merge the pull request that adds this file. It sets `public/CNAME`, the site address, canonical
   links, sitemap and both `security.txt` files to the naked domain. Wait for "Deploy to GitHub
   Pages" to finish.
2. In Cloudflare, delete three of the four Squarespace A records: 198.185.159.145, 198.49.23.144 and
   198.49.23.145. The old site stays up on the fourth. Workflow 120 removes only one old address and
   refuses to start while others would stay beside GitHub's.
3. Check that the newsletter image item in #136 is ticked. If it is not, stop here and fix it first.
   Then, in Cloudflare, delete the `staging` CNAME.
4. Wait at least 5 minutes after deleting the records. Workflow 120 reads public DNS and refuses to
   start while it still sees the deleted addresses. If it refuses, wait and start it again. Nothing
   has changed at that point. Then start workflow 120 in FFC-Cloudflare-Automation:

   ```bash
   gh workflow run 120-bulk-cutover-to-github-pages.yml -f domains=centralpa4thfest.org \
     -f purpose="first go-live" -f skip_cname=true -f legacy_apex_ip=198.185.159.144 -f dry_run=false
   ```

   Run it first without `dry_run=false` to see the plan.

5. Approve `cloudflare-prod-write`, then `github-prod` as soon as it appears. Between the two,
   visitors see a GitHub 404 or a security warning. Approve the second one at once: GitHub can't
   start on the certificate before it.
6. Note the time of the second approval and watch `https://centralpa4thfest.org/` and
   `https://www.centralpa4thfest.org/`. Both need a valid certificate.
7. After 15 minutes, if either still fails, open the repository's Settings, Pages. Opening that page
   makes GitHub check the DNS again. Workflow 120 stops waiting after about 10 minutes and can turn
   red; that alone is not a reason to go back.
8. After 60 minutes, if either still fails, follow "The way back". Returning visitors can use the
   old site again as soon as their DNS updates, about 5 minutes.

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

This works as long as the Squarespace website plan is active (it renews April 26, 2027) and the old
site's certificates are valid. On December 23, 2026 the newest ones ran to February 10, 2027 for
`www` and February 15, 2027 for the naked domain. Look the dates up again on the day of the switch
and write them here. After the earlier date, going back can lock visitors out until Squarespace
issues new ones.

1. In Cloudflare, delete GitHub's four A records and add the four Squarespace ones from the table.
2. Point `www` back at `ext-sq.squarespace.com`.
3. Check that `https://www.centralpa4thfest.org/` opens the old site without a warning, and that
   `https://centralpa4thfest.org/` forwards to it.
4. To see the new site again, first set the custom domain in the repository's Settings, Pages to
   `staging.centralpa4thfest.org`. Then, in Cloudflare, add the CNAME `staging` to
   `freeforcharity.github.io`, DNS only. Keep that order, so the name never points at GitHub without
   a repository holding it.
5. Before trying the switch again, start from step 2 of "The switch". The pull request is already
   merged.

Visitors are back on the old site within about 5 minutes. Mail is not involved either way.

Keep Squarespace for at least two weeks after a clean switch, then Derek, who owns the account, can
cancel the website plan (#40). Keep the domain registration there until it is transferred (#26).
