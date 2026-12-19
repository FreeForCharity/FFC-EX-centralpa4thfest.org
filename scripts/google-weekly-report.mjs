#!/usr/bin/env node
/**
 * Weekly read-only Google report for 4th Fest (#91, #101).
 *
 * Signs in the same keyless way as google-smoke.mjs and writes a short
 * Markdown summary: Workspace sign-in safety, website visitors and Google
 * Search results.
 *
 * This repository is public, so its logs and job summaries are too. Print
 * counts only: never names, email addresses, response bodies or tokens.
 */
import { appendFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { resolve } from 'node:path'
import { SCOPE, delegatedToken, iamUrl, post, request } from './google-smoke.mjs'

const DIRECTORY = 'https://admin.googleapis.com/admin/directory/v1'
const NEVER = '1970-01-01T00:00:00.000Z'

const REQUIRED = [
  'GOOGLE_AUTH_TOKEN',
  'GCP_SA',
  'GCP_SA_GA',
  'GWS_CUSTOMER_ID',
  'GWS_ADMIN_SUBJECT',
  'GA4_PROPERTY',
  'GSC_SITE',
]

/** Turn the user list into counts. Nothing that identifies a person leaves here. */
export function summarizeUsers(users) {
  const active = users.filter((u) => !u.suspended)
  return {
    users: active.length,
    suspended: users.length - active.length,
    superAdmins: active.filter((u) => u.isAdmin).length,
    without2sv: active.filter((u) => !u.isEnrolledIn2Sv).length,
    adminsWithout2sv: active.filter((u) => u.isAdmin && !u.isEnrolledIn2Sv).length,
    neverSignedIn: active.filter((u) => !u.lastLoginTime || u.lastLoginTime === NEVER).length,
  }
}

async function workspace(env, mask) {
  const token = await delegatedToken(env, 'admin.directory.user.readonly', mask)
  const users = []
  let pageToken = ''
  do {
    const url =
      `${DIRECTORY}/users?customer=${encodeURIComponent(env.GWS_CUSTOMER_ID)}&maxResults=500` +
      `&fields=nextPageToken,users(isAdmin,isEnrolledIn2Sv,suspended,lastLoginTime)` +
      (pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : '')
    const body = await request('users', url, { headers: { Authorization: `Bearer ${token}` } })
    users.push(...(body.users ?? []))
    pageToken = body.nextPageToken ?? ''
  } while (pageToken)
  return summarizeUsers(users)
}

/** Sum the first metric row of a GA4 report into { metricName: number }. */
export function readTotals(body, names) {
  const values = body.rows?.[0]?.metricValues ?? []
  return Object.fromEntries(names.map((name, i) => [name, Number(values[i]?.value ?? 0)]))
}

async function analytics(env, mask) {
  const { accessToken } = await request(
    'generateAccessToken',
    iamUrl(env.GCP_SA_GA, 'generateAccessToken'),
    post(env.GOOGLE_AUTH_TOKEN, { scope: [`${SCOPE}analytics.readonly`], lifetime: '600s' })
  )
  mask(accessToken)
  const metrics = ['activeUsers', 'sessions', 'screenPageViews']
  const report = (startDate, endDate) =>
    request(
      'analytics report',
      `https://analyticsdata.googleapis.com/v1beta/properties/${env.GA4_PROPERTY}:runReport`,
      post(accessToken, {
        dateRanges: [{ startDate, endDate }],
        metrics: metrics.map((name) => ({ name })),
      })
    ).then((body) => readTotals(body, metrics))
  const [thisWeek, lastWeek] = await Promise.all([
    report('7daysAgo', 'yesterday'),
    report('14daysAgo', '8daysAgo'),
  ])
  return { thisWeek, lastWeek }
}

async function searchConsole(env, mask) {
  const token = await delegatedToken(env, 'webmasters.readonly', mask)
  const day = (offset) => new Date(Date.now() - offset * 86_400_000).toISOString().slice(0, 10)
  // Search data arrives about three days late, so report the 28 days before that.
  const body = await request(
    'search report',
    `https://www.googleapis.com/webmasters/v3/sites/${encodeURIComponent(env.GSC_SITE)}/searchAnalytics/query`,
    post(token, { startDate: day(31), endDate: day(3) })
  )
  const row = body.rows?.[0] ?? {}
  return {
    clicks: row.clicks ?? 0,
    impressions: row.impressions ?? 0,
    position: row.position ? Number(row.position.toFixed(1)) : null,
  }
}

const change = (now, before) =>
  before ? `${now >= before ? '+' : ''}${Math.round(((now - before) / before) * 100)}%` : 'n/a'

/** Build the Markdown report. A failed section says so and the rest still shows. */
export function renderReport({ workspace: ws, analytics: ga, search: sc }) {
  const lines = ['# 4th Fest weekly Google report', '']
  lines.push('## Workspace sign-in safety', '')
  if (ws.error) lines.push(`Could not read: ${ws.error}`)
  else {
    lines.push(
      '| Check | Count |',
      '|---|---|',
      `| Active accounts | ${ws.users} |`,
      `| Super admins | ${ws.superAdmins} |`,
      `| Accounts without 2-step verification | ${ws.without2sv} |`,
      `| Super admins without 2-step verification | ${ws.adminsWithout2sv} |`,
      `| Accounts never signed in | ${ws.neverSignedIn} |`,
      `| Suspended accounts | ${ws.suspended} |`
    )
    if (ws.adminsWithout2sv) lines.push('', '**A super admin has no 2-step verification.**')
  }
  lines.push('', '## Website visitors (last 7 days vs the week before)', '')
  if (ga.error) lines.push(`Could not read: ${ga.error}`)
  else {
    lines.push('| Measure | This week | Change |', '|---|---|---|')
    for (const [label, key] of [
      ['Visitors', 'activeUsers'],
      ['Visits', 'sessions'],
      ['Page views', 'screenPageViews'],
    ])
      lines.push(
        `| ${label} | ${ga.thisWeek[key]} | ${change(ga.thisWeek[key], ga.lastWeek[key])} |`
      )
  }
  lines.push('', '## Google Search (28 days, ending 3 days ago)', '')
  if (sc.error) lines.push(`Could not read: ${sc.error}`)
  else
    lines.push(
      '| Measure | Value |',
      '|---|---|',
      `| Clicks | ${sc.clicks} |`,
      `| Times shown | ${sc.impressions} |`,
      `| Average position | ${sc.position ?? 'n/a'} |`
    )
  return lines.join('\n') + '\n'
}

export async function buildReport(env, { mask = () => {} } = {}) {
  const missing = REQUIRED.filter((name) => !env[name])
  if (missing.length) throw new Error(`Missing settings: ${missing.join(', ')}`)
  const safe = (run) => run(env, mask).catch((error) => ({ error: error.message }))
  const [ws, ga, sc] = await Promise.all([safe(workspace), safe(analytics), safe(searchConsole)])
  return { workspace: ws, analytics: ga, search: sc }
}

async function main() {
  const mask = (value) => {
    if (value && process.env.GITHUB_ACTIONS) console.log(`::add-mask::${value}`)
  }
  const data = await buildReport(process.env, { mask })
  const markdown = renderReport(data)
  console.log(markdown)
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, markdown)
  const failed = Object.values(data).filter((section) => section.error).length
  process.exitCode = failed ? 1 : 0
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error(error.message)
    process.exitCode = 1
  })
}
