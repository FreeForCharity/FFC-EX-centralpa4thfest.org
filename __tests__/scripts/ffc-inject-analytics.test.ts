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
  const { loaderScript } = await load()
  document.head.innerHTML = ''
  document.body.innerHTML = PAGE
  const code = loaderScript('GTM-TEST123').replace(/^<script[^>]*>|<\/script>$/g, '')
  window.eval(code)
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
    for (const listener of added.splice(0)) document.removeEventListener('click', listener)
  })

  beforeEach(() => {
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
})
