/**
 * @jest-environment-options {"url": "https://www.centralpa4thfest.org/"}
 *
 * A production host, because the loader treats localhost as internal
 * (localhost is covered in ffc-inject-analytics-automated.test.ts).
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { GTM_ID } from '@/lib/analytics.config'

const PAGE =
  '<html><head></head><body><div id="ffc-cookie-notice">' +
  '<button data-ffc-consent="accept"></button><button data-ffc-consent="decline"></button>' +
  '</div><p><span hidden> | <a href="#" id="ffc-sale-share-link">Do Not Sell or Share</a></span></p>' +
  '</body></html>'

const load = () => import('../../scripts/ffc-inject-analytics.mjs')

function setChoice(analytics: boolean, marketing = false) {
  const value = encodeURIComponent(JSON.stringify({ analytics, functional: analytics, marketing }))
  document.cookie = `cookie-consent=${value}; path=/`
}

function click(choice: string) {
  document.querySelector<HTMLElement>(`[data-ffc-consent=${choice}]`)!.click()
}

const gtmScripts = () => document.querySelectorAll('script[src*="googletagmanager.com/gtm.js"]')

async function startPage() {
  const { loaderCode } = await load()
  document.head.innerHTML = ''
  document.body.innerHTML = PAGE
  window.eval(loaderCode('GTM-TEST123'))
}

describe('static page analytics loader', () => {
  // Each page load adds a click listener to the shared document, so remove it.
  const added: EventListener[] = []
  const realAdd = document.addEventListener.bind(document)

  beforeAll(() => {
    document.addEventListener = ((type: string, listener: EventListener) => {
      added.push(listener)
      realAdd(type, listener)
    }) as typeof document.addEventListener
  })

  afterAll(() => {
    document.addEventListener = realAdd
  })

  afterEach(() => {
    for (const listener of added.splice(0)) {
      document.removeEventListener('click', listener)
      document.removeEventListener('ffc:form-send', listener)
    }
  })

  beforeEach(() => {
    localStorage.clear()
    for (const c of document.cookie.split(';'))
      document.cookie = `${c.split('=')[0].trim()}=; path=/; max-age=0`
    ;(window as unknown as { dataLayer?: unknown[] }).dataLayer = undefined
  })

  it('reads the container id the site is configured with', async () => {
    const { readGtmId } = await load()
    const source = readFileSync(join(process.cwd(), 'src/lib/analytics.config.ts'), 'utf8')
    expect(readGtmId(source)).toBe(GTM_ID.trim())
  })

  it('accepts an empty id and rejects anything that is not a container id', async () => {
    const { readGtmId } = await load()
    expect(readGtmId("export const GTM_ID: string = ''")).toBe('')
    expect(() => readGtmId("export const GTM_ID: string = 'x;alert(1)'")).toThrow()
    expect(() => readGtmId('nothing here')).toThrow()
  })

  it('adds the loader once, and only to pages with the cookie notice', async () => {
    const { injectLoader, LOADER_ID } = await load()
    const once = injectLoader(PAGE, 'GTM-TEST123')
    expect(once).toContain(LOADER_ID)
    expect(injectLoader(once, 'GTM-TEST123')).toBe(once)
    expect(injectLoader('<body></body>', 'GTM-TEST123')).toBe('<body></body>')
    expect(injectLoader(PAGE, '')).toBe(PAGE)
  })

  const calls = () =>
    (window as unknown as { dataLayer: unknown[] }).dataLayer
      .filter((e) => e && typeof e === 'object' && !Array.isArray(e) && 0 in (e as object))
      .map((e) => Array.from(e as ArrayLike<unknown>))
  const defaults = () => calls().filter((c) => c[0] === 'consent' && c[1] === 'default')
  const updates = () => calls().filter((c) => c[0] === 'consent' && c[1] === 'update')

  it('denies everything in the EEA, UK and Switzerland and grants elsewhere by default', async () => {
    const { EU_CONSENT_REGIONS: inScript } = await load()
    const { EU_CONSENT_REGIONS } = await import('@/lib/consent-mode')
    expect(inScript).toEqual([...EU_CONSENT_REGIONS])
    await startPage()
    const [regional, rest] = defaults().map((c) => c[2] as Record<string, unknown>)
    expect(regional).toMatchObject({
      analytics_storage: 'denied',
      ad_storage: 'denied',
      ad_user_data: 'denied',
      ad_personalization: 'denied',
      security_storage: 'granted',
      wait_for_update: 500,
      region: [...EU_CONSENT_REGIONS],
    })
    expect(rest).toMatchObject({
      analytics_storage: 'granted',
      ad_storage: 'granted',
      ad_user_data: 'granted',
      ad_personalization: 'denied',
      personalization_storage: 'denied',
    })
    expect(rest).not.toHaveProperty('region')
    expect(calls()).toContainEqual(['set', 'url_passthrough', true])
    expect(calls()).toContainEqual(['set', 'ads_data_redaction', true])
  })

  it('loads Tag Manager on every visit, after the consent defaults', async () => {
    await startPage()
    expect(gtmScripts()).toHaveLength(1)
    const layer = (window as unknown as { dataLayer: unknown[] }).dataLayer
    const start = layer.findIndex((e) => e && typeof e === 'object' && 'gtm.start' in e)
    const firstDefault = layer.findIndex(
      (e) => e && typeof e === 'object' && (e as ArrayLike<unknown>)[1] === 'default'
    )
    expect(firstDefault).toBeGreaterThanOrEqual(0)
    expect(start).toBeGreaterThan(firstDefault)
  })

  it('denies advertising everywhere for Global Privacy Control or a stored opt-out', async () => {
    localStorage.setItem('ffc-sale-share-opt-out', 'true')
    await startPage()
    expect(defaults()[1][2]).toMatchObject({ ad_storage: 'denied', ad_user_data: 'denied' })
    setChoice(true, true)
    click('accept')
    expect(updates().pop()![2]).toMatchObject({
      analytics_storage: 'granted',
      ad_storage: 'denied',
    })
  })

  it('applies a stored Accept, and withdraws consent and cookies on Decline', async () => {
    setChoice(true, true)
    await startPage()
    expect(updates()[0][2]).toMatchObject({ analytics_storage: 'granted', ad_storage: 'granted' })

    document.cookie = '_ga=GA1.1.1; path=/'
    document.cookie = '_ga_TEST=GS1; path=/'
    setChoice(false)
    click('decline')
    expect(updates().pop()![2]).toMatchObject({
      analytics_storage: 'denied',
      ad_storage: 'denied',
      ad_user_data: 'denied',
    })
    expect(document.cookie).not.toContain('_ga')
  })

  it('shows the opt-out link, and using it stops advertising sharing and clears its cookies', async () => {
    await startPage()
    const link = document.getElementById('ffc-sale-share-link')!
    expect(link.closest('[hidden]')).toBeNull()
    document.cookie = '_gcl_au=1.1; path=/'
    document.cookie = '_ga=GA1.1.1; path=/'
    link.click()
    expect(localStorage.getItem('ffc-sale-share-opt-out')).toBe('true')
    expect(updates().pop()![2]).toMatchObject({ ad_storage: 'denied', ad_user_data: 'denied' })
    expect(document.cookie).not.toContain('_gcl_au')
    expect(document.cookie).toContain('_ga=')
    const done = document.getElementById('ffc-sale-share-link')!
    expect(done.tagName).toBe('SPAN')
    expect(done.textContent).toBe('Advertising sharing is off')
  })

  it('tells a visitor who already opted out that sharing is off', async () => {
    localStorage.setItem('ffc-sale-share-opt-out', 'true')
    await startPage()
    expect(document.getElementById('ffc-sale-share-link')!.textContent).toBe(
      'Advertising sharing is off'
    )
  })

  const layer = () => (window as unknown as { dataLayer: Record<string, unknown>[] }).dataLayer
  const events = () =>
    layer().filter((e) => e && typeof e === 'object' && 'event' in e && !('gtm.start' in e))

  function clickLink(href: string, text = 'Go') {
    const a = document.createElement('a')
    a.href = href
    a.textContent = text
    a.addEventListener('click', (e) => e.preventDefault())
    document.body.appendChild(a)
    a.click()
  }

  it('turns donate, 4K, email and phone clicks into events', async () => {
    await startPage()
    clickLink(
      'https://secure.givelively.org/donate/central-pennsylvania-july-4th-inc?ref=1',
      ' Donate  now '
    )
    clickLink('https://www.zeffy.com/en-US/donation-form/x')
    clickLink('https://runsignup.com/Race/PA/UniversityPark/Firecracker4K4thFest')
    clickLink('mailto:info@centralpa4thfest.org?subject=Hi&body=private%20answers')
    clickLink('tel:+18145551212')
    clickLink('https://notgivelively.org/')
    expect(events().map((e) => e.event)).toEqual([
      'donate_click',
      'donate_click',
      'register_4k_click',
      'email_click',
      'phone_click',
    ])
    expect(events()[0].link_text).toBe('Donate now')
    expect(events()[3].link_url).toBe('mailto:info@centralpa4thfest.org')
  })

  it('turns form sends into events without the answers', async () => {
    await startPage()
    for (const form of ['sponsor', 'volunteer', 'newsletter', 'other'])
      document.dispatchEvent(new CustomEvent('ffc:form-send', { detail: { form } }))
    expect(events()).toEqual([
      { event: 'sponsor_form_send', form_type: 'sponsor' },
      { event: 'volunteer_form_send', form_type: 'volunteer' },
      { event: 'newsletter_signup', form_type: 'newsletter' },
      { event: 'form_send', form_type: 'other' },
    ])
  })

  it('marks a device as internal with ?internal=1 and clears it with ?internal=0', async () => {
    window.history.replaceState(null, '', '/?internal=1')
    await startPage()
    expect(layer()).toContainEqual({ traffic_type: 'internal' })
    // The page_view the Google tag sends on load only picks the flag up from a gtag set.
    expect(
      layer().some((e) => {
        const a = Array.from(e as unknown as ArrayLike<unknown>)
        return a[0] === 'set' && (a[1] as { traffic_type?: string })?.traffic_type === 'internal'
      })
    ).toBe(true)
    expect(localStorage.getItem('ffc-internal')).toBe('1')

    window.history.replaceState(null, '', '/?internal=0')
    ;(window as unknown as { dataLayer?: unknown[] }).dataLayer = undefined
    await startPage()
    expect(localStorage.getItem('ffc-internal')).toBeNull()
    expect(layer() ?? []).not.toContainEqual({ traffic_type: 'internal' })
    window.history.replaceState(null, '', '/')
  })

  it('marks automated browsers (navigator.webdriver) as internal', async () => {
    Object.defineProperty(navigator, 'webdriver', { value: true, configurable: true })
    try {
      ;(window as unknown as { dataLayer?: unknown[] }).dataLayer = undefined
      await startPage()
      expect(layer()).toContainEqual({ traffic_type: 'internal' })
    } finally {
      Object.defineProperty(navigator, 'webdriver', { value: false, configurable: true })
    }
  })
})
