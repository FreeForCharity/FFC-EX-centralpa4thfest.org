#!/usr/bin/env node
/**
 * Read-only smoke test for keyless Google access from GitHub Actions (#91, #101).
 *
 * The workflow signs in with Workload Identity Federation and passes the
 * federated token in as GOOGLE_AUTH_TOKEN. No service account key exists. For
 * each delegated scope this asks IAM Credentials to sign a JWT as GCP_SA for
 * GWS_ADMIN_SUBJECT, swaps it for a token, and makes one read call.
 *
 * This repository is public, so its logs are too. Print counts and error codes
 * only: never names, email addresses, response bodies or tokens.
 */
import { fileURLToPath } from 'node:url'
import { resolve } from 'node:path'

export const SCOPE = 'https://www.googleapis.com/auth/'
const DIRECTORY = 'https://admin.googleapis.com/admin/directory/v1'

/** One read call per delegated scope. `count` turns a response into a number. */
export function delegatedChecks(env) {
  const customer = encodeURIComponent(env.GWS_CUSTOMER_ID)
  const size = (key) => (body) => (body[key] ?? []).length
  return [
    {
      name: 'Workspace users',
      scope: 'admin.directory.user.readonly',
      url: `${DIRECTORY}/users?customer=${customer}&maxResults=500&fields=users(id)`,
      count: size('users'),
    },
    {
      name: 'Workspace groups',
      scope: 'admin.directory.group.readonly',
      url: `${DIRECTORY}/groups?customer=${customer}&maxResults=200&fields=groups(id)`,
      count: size('groups'),
    },
    {
      name: 'Organizational units',
      scope: 'admin.directory.orgunit.readonly',
      url: `${DIRECTORY}/customer/${customer}/orgunits?type=all`,
      count: size('organizationUnits'),
    },
    {
      name: 'Workspace domains',
      scope: 'admin.directory.domain.readonly',
      url: `${DIRECTORY}/customer/${customer}/domains`,
      count: size('domains'),
    },
    {
      name: 'Admin audit report',
      scope: 'admin.reports.audit.readonly',
      url: 'https://admin.googleapis.com/admin/reports/v1/activity/users/all/applications/admin?maxResults=10&fields=items(id)',
      count: size('items'),
    },
    {
      name: 'Analytics property',
      scope: 'analytics.readonly',
      url: `https://analyticsadmin.googleapis.com/v1beta/properties/${env.GA4_PROPERTY}/dataStreams`,
      count: size('dataStreams'),
      min: 1,
    },
    {
      name: 'Tag Manager container',
      scope: 'tagmanager.readonly',
      url: `https://tagmanager.googleapis.com/tagmanager/v2/accounts/${env.GTM_ACCOUNT}/containers/${env.GTM_CONTAINER}`,
      count: (body) => (body.containerId ? 1 : 0),
      min: 1,
    },
    {
      name: 'Search Console sites',
      scope: 'webmasters.readonly',
      url: 'https://www.googleapis.com/webmasters/v3/sites',
      count: size('siteEntry'),
    },
  ]
}

const REQUIRED = [
  'GOOGLE_AUTH_TOKEN',
  'GCP_SA',
  'GCP_SA_GA',
  'GWS_CUSTOMER_ID',
  'GWS_ADMIN_SUBJECT',
  'GA4_PROPERTY',
  'GTM_ACCOUNT',
  'GTM_CONTAINER',
]

/** Fetch JSON. Failures carry the step and status, never the response body. */
export async function request(step, url, options) {
  const response = await fetch(url, { ...options, signal: AbortSignal.timeout(30_000) })
  if (!response.ok) throw new Error(`${step}: HTTP ${response.status}`)
  return response.json()
}

export const post = (token, body) => ({
  method: 'POST',
  headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
})

export const iamUrl = (account, method) =>
  `https://iamcredentials.googleapis.com/v1/projects/-/serviceAccounts/${account}:${method}`

export async function delegatedToken(env, scope, mask) {
  const now = Math.floor(Date.now() / 1000)
  const payload = JSON.stringify({
    iss: env.GCP_SA,
    sub: env.GWS_ADMIN_SUBJECT,
    scope: SCOPE + scope,
    aud: 'https://oauth2.googleapis.com/token',
    iat: now,
    exp: now + 600,
  })
  const { signedJwt } = await request(
    'signJwt',
    iamUrl(env.GCP_SA, 'signJwt'),
    post(env.GOOGLE_AUTH_TOKEN, { payload })
  )
  mask(signedJwt)
  const { access_token: token } = await request(
    'token exchange (is this scope delegated?)',
    'https://oauth2.googleapis.com/token',
    {
      method: 'POST',
      body: new URLSearchParams({
        grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
        assertion: signedJwt,
      }),
    }
  )
  mask(token)
  return token
}

/** The Analytics reader signs in as itself, with no delegation. */
async function analyticsReaderCheck(env, mask) {
  const { accessToken } = await request(
    'generateAccessToken',
    iamUrl(env.GCP_SA_GA, 'generateAccessToken'),
    post(env.GOOGLE_AUTH_TOKEN, { scope: [`${SCOPE}analytics.readonly`], lifetime: '600s' })
  )
  mask(accessToken)
  const body = await request(
    'report',
    `https://analyticsdata.googleapis.com/v1beta/properties/${env.GA4_PROPERTY}:runReport`,
    post(accessToken, {
      dateRanges: [{ startDate: '7daysAgo', endDate: 'today' }],
      metrics: [{ name: 'activeUsers' }],
    })
  )
  return (body.rows ?? []).length
}

/** Run every check, even after a failure. Returns one result per check. */
export async function runChecks(env, { log = console.log, mask = () => {} } = {}) {
  const missing = REQUIRED.filter((name) => !env[name])
  if (missing.length) throw new Error(`Missing settings: ${missing.join(', ')}`)

  const checks = delegatedChecks(env).map((check) => ({
    name: check.name,
    min: check.min ?? 0,
    run: async () => {
      const token = await delegatedToken(env, check.scope, mask)
      const headers = { Authorization: `Bearer ${token}` }
      return check.count(await request('read', check.url, { headers }))
    },
  }))
  checks.push({
    name: 'Analytics report (reader account)',
    min: 0,
    run: () => analyticsReaderCheck(env, mask),
  })

  const results = await Promise.all(
    checks.map(async ({ name, min, run }) => {
      try {
        const count = await run()
        if (count < min) return { name, ok: false, detail: 'not visible to this account' }
        return { name, ok: true, detail: `${count} found` }
      } catch (error) {
        return { name, ok: false, detail: error.message }
      }
    })
  )
  for (const { name, ok, detail } of results) log(`${ok ? 'PASS' : 'FAIL'}  ${name}: ${detail}`)
  return results
}

async function main() {
  const mask = (value) => {
    if (value && process.env.GITHUB_ACTIONS) console.log(`::add-mask::${value}`)
  }
  const results = await runChecks(process.env, { mask })
  const failed = results.filter(({ ok }) => !ok).length
  console.log(failed ? `${failed} of ${results.length} checks failed` : 'All checks passed')
  process.exitCode = failed ? 1 : 0
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error(error.message)
    process.exitCode = 1
  })
}
