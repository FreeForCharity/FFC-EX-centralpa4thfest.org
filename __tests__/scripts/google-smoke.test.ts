const ENV = {
  GOOGLE_AUTH_TOKEN: 'federated-token',
  GCP_SA: 'reader@example.iam.gserviceaccount.com',
  GCP_SA_GA: 'ga@example.iam.gserviceaccount.com',
  GWS_CUSTOMER_ID: 'C000',
  GWS_ADMIN_SUBJECT: 'automation@example.org',
  GA4_PROPERTY: '1',
  GTM_ACCOUNT: '2',
  GTM_CONTAINER: '3',
}

const load = () => import('../../scripts/google-smoke.mjs')
const reply = (body: unknown, status = 200) => ({
  ok: status < 400,
  status,
  json: async () => body,
})

describe('Google smoke test', () => {
  const realFetch = global.fetch
  const realTimeout = AbortSignal.timeout
  let calls: Array<{ url: string; method: string; body: string }>
  let deniedScope = ''

  beforeEach(() => {
    calls = []
    deniedScope = ''
    AbortSignal.timeout = () => new AbortController().signal
    global.fetch = jest.fn(async (url: string, options: RequestInit = {}) => {
      const body = String(options.body ?? '')
      calls.push({ url, method: options.method ?? 'GET', body })
      if (url.endsWith(':signJwt')) {
        const { scope } = JSON.parse(JSON.parse(body).payload)
        return reply({ signedJwt: `jwt:${scope}` })
      }
      if (url.endsWith(':generateAccessToken')) return reply({ accessToken: 'ga-token' })
      if (url === 'https://oauth2.googleapis.com/token')
        return deniedScope && decodeURIComponent(body).endsWith(deniedScope)
          ? reply({ error: 'unauthorized_client' }, 401)
          : reply({ access_token: 'user-token' })
      return reply({
        users: [{ primaryEmail: 'someone@example.org' }],
        dataStreams: [{}],
        containerId: '3',
      })
    }) as unknown as typeof fetch
  })

  afterEach(() => {
    global.fetch = realFetch
    AbortSignal.timeout = realTimeout
  })

  it('passes, signs as the automation user, and only reads', async () => {
    const { runChecks } = await load()
    const results = await runChecks(ENV, { log: () => {} })
    expect(results.filter((r: { ok: boolean }) => !r.ok)).toEqual([])
    const signed = calls.filter((c) => c.url.endsWith(':signJwt'))
    for (const call of signed) {
      const payload = JSON.parse(JSON.parse(call.body).payload)
      expect(payload.sub).toBe(ENV.GWS_ADMIN_SUBJECT)
      expect(payload.scope).toMatch(/\.readonly$/)
    }
    const writes = calls.filter(
      (c) =>
        c.method !== 'GET' &&
        !/:(signJwt|generateAccessToken|runReport)$|oauth2\.googleapis\.com\/token$/.test(c.url)
    )
    expect(writes).toEqual([])
  })

  it('never logs tokens or account details', async () => {
    const { runChecks } = await load()
    const lines: string[] = []
    await runChecks(ENV, { log: (line: string) => lines.push(line) })
    expect(lines.join('\n')).not.toMatch(/token|jwt:|@/)
  })

  it('reports one missing permission without hiding the other results', async () => {
    const { runChecks } = await load()
    deniedScope = 'webmasters.readonly'
    const results = await runChecks(ENV, { log: () => {} })
    const failed = results.filter((r: { ok: boolean }) => !r.ok)
    expect(failed).toHaveLength(1)
    expect(failed[0].detail).toContain('HTTP 401')
  })

  it('stops when a setting is missing', async () => {
    const { runChecks } = await load()
    await expect(runChecks({ ...ENV, GCP_SA: '' })).rejects.toThrow('GCP_SA')
  })
})
