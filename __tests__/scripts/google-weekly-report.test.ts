export {}

const ENV = {
  GOOGLE_AUTH_TOKEN: 'federated-token',
  GCP_SA: 'reader@example.iam.gserviceaccount.com',
  GCP_SA_GA: 'ga@example.iam.gserviceaccount.com',
  GWS_CUSTOMER_ID: 'C000',
  GWS_ADMIN_SUBJECT: 'automation@example.org',
  GA4_PROPERTY: '1',
  GSC_SITE: 'sc-domain:example.org',
}

const load = () => import('../../scripts/google-weekly-report.mjs')
const reply = (body: unknown, status = 200) => ({
  ok: status < 400,
  status,
  json: async () => body,
})

const USERS = [
  {
    primaryEmail: 'a@example.org',
    isAdmin: true,
    isEnrolledIn2Sv: true,
    lastLoginTime: '2026-12-01T00:00:00.000Z',
  },
  {
    primaryEmail: 'b@example.org',
    isAdmin: true,
    isEnrolledIn2Sv: false,
    lastLoginTime: '1970-01-01T00:00:00.000Z',
  },
  {
    primaryEmail: 'c@example.org',
    isAdmin: false,
    isEnrolledIn2Sv: false,
    lastLoginTime: '2026-12-01T00:00:00.000Z',
  },
  { primaryEmail: 'd@example.org', suspended: true },
]

describe('Google weekly report', () => {
  const realFetch = global.fetch
  const realTimeout = AbortSignal.timeout
  let calls: Array<{ url: string; method: string; body: string }>
  let failAnalytics = false

  beforeEach(() => {
    calls = []
    failAnalytics = false
    AbortSignal.timeout = () => new AbortController().signal
    global.fetch = jest.fn(async (url: string, options: RequestInit = {}) => {
      const body = String(options.body ?? '')
      calls.push({ url, method: options.method ?? 'GET', body })
      if (url.endsWith(':signJwt')) return reply({ signedJwt: 'jwt' })
      if (url.endsWith(':generateAccessToken'))
        return failAnalytics ? reply({}, 403) : reply({ accessToken: 'ga-token' })
      if (url === 'https://oauth2.googleapis.com/token') return reply({ access_token: 'tok' })
      if (url.includes('/users?')) return reply({ users: USERS })
      if (url.endsWith(':runReport')) {
        const week = JSON.parse(body).dateRanges[0].startDate === '7daysAgo' ? 2 : 1
        return reply({
          rows: [{ metricValues: [{ value: `${10 * week}` }, { value: '5' }, { value: '9' }] }],
        })
      }
      if (url.includes('/searchAnalytics/query'))
        return reply({ rows: [{ clicks: 4, impressions: 100, position: 7.26 }] })
      return reply({}, 404)
    }) as unknown as typeof fetch
  })

  afterEach(() => {
    global.fetch = realFetch
    AbortSignal.timeout = realTimeout
  })

  it('counts accounts without exposing who they are', async () => {
    const { buildReport, renderReport } = await load()
    const data = await buildReport(ENV)
    expect(data.workspace).toEqual({
      users: 3,
      suspended: 1,
      superAdmins: 2,
      without2sv: 2,
      adminsWithout2sv: 1,
      neverSignedIn: 1,
    })
    const markdown = renderReport(data)
    expect(markdown).not.toMatch(/@|token|jwt/)
    expect(markdown).toContain('A super admin has no 2-step verification')
    expect(markdown).toContain('| Visitors | 20 | +100% |')
    expect(markdown).toContain('| Average position | 7.3 |')
  })

  it('only reads', async () => {
    const { buildReport } = await load()
    await buildReport(ENV)
    const writes = calls.filter(
      (c) =>
        c.method !== 'GET' &&
        !/:(signJwt|generateAccessToken|runReport)$|oauth2\.googleapis\.com\/token$|searchAnalytics\/query$/.test(
          c.url
        )
    )
    expect(writes).toEqual([])
  })

  it('keeps the other sections when one fails', async () => {
    const { buildReport, renderReport } = await load()
    failAnalytics = true
    const data = await buildReport(ENV)
    expect(data.analytics.error).toContain('HTTP 403')
    const markdown = renderReport(data)
    expect(markdown).toContain('Could not read: generateAccessToken: HTTP 403')
    expect(markdown).toContain('| Clicks | 4 |')
  })

  it('stops when a setting is missing', async () => {
    const { buildReport } = await load()
    await expect(buildReport({ ...ENV, GSC_SITE: '' })).rejects.toThrow('GSC_SITE')
  })
})
