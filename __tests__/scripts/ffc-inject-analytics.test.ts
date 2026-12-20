import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { GTM_ID } from '@/lib/analytics.config'

const PAGE =
  '<html><head></head><body><div id="ffc-cookie-notice">' +
  '<button data-ffc-consent="accept"></button><button data-ffc-consent="decline"></button>' +
  '</div></body></html>'

const load = () => import('../../scripts/ffc-inject-analytics.mjs')

function setChoice(analytics: boolean) {
  document.cookie = `cookie-consent=${encodeURIComponent(JSON.stringify({ analytics }))}; path=/`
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

  it('requests nothing before a choice or after Decline', async () => {
    await startPage()
    expect(gtmScripts()).toHaveLength(0)
    setChoice(false)
    click('decline')
    expect(gtmScripts()).toHaveLength(0)
  })

  it('loads once after Accept, and withdraws consent and cookies on Decline', async () => {
    await startPage()
    setChoice(true)
    click('accept')
    click('accept')
    expect(gtmScripts()).toHaveLength(1)

    document.cookie = '_ga=GA1.1.1; path=/'
    document.cookie = '_ga_TEST=GS1; path=/'
    setChoice(false)
    click('decline')
    const layer = (window as unknown as { dataLayer: ArrayLike<unknown>[] }).dataLayer
    expect(Array.from(layer[layer.length - 1])).toEqual([
      'consent',
      'update',
      { analytics_storage: 'denied' },
    ])
    expect(document.cookie).not.toContain('_ga')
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

  it('sends no conversion events before consent', async () => {
    await startPage()
    clickLink('https://secure.givelively.org/donate/x')
    document.dispatchEvent(new CustomEvent('ffc:form-send', { detail: { form: 'sponsor' } }))
    expect(layer() ?? []).toHaveLength(0)
  })

  it('turns donate, 4K, email and phone clicks into events after consent', async () => {
    await startPage()
    setChoice(true)
    click('accept')
    clickLink(
      'https://secure.givelively.org/donate/central-pennsylvania-july-4th-inc?ref=1',
      ' Donate  now '
    )
    clickLink('https://www.zeffy.com/en-US/donation-form/x')
    clickLink('https://runsignup.com/Race/PA/UniversityPark/Firecracker4K4thFest')
    clickLink('mailto:centralpa4thfest@gmail.com?subject=Hi&body=private%20answers')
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
    expect(events()[3].link_url).toBe('mailto:centralpa4thfest@gmail.com')
  })

  it('turns form sends into events without the answers', async () => {
    await startPage()
    setChoice(true)
    click('accept')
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
    setChoice(true)
    click('accept')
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
})
