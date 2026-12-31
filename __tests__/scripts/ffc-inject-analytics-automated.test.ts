/**
 * jsdom's default URL is http://localhost/, which the loader and the consent
 * bootstrap treat as internal: CI runs (Playwright, Lighthouse) serve the
 * built site from localhost on GitHub's cloud runners and must not be counted
 * as real visitors in GA4.
 */
import { CONSENT_MODE_BOOTSTRAP } from '@/lib/consent-mode'

const load = () => import('../../scripts/ffc-inject-analytics.mjs')
const layer = () => (window as unknown as { dataLayer?: unknown[] }).dataLayer ?? []
const setsInternal = () =>
  layer().some((e) => {
    const a = Array.from(e as unknown as ArrayLike<unknown>)
    return a[0] === 'set' && (a[1] as { traffic_type?: string })?.traffic_type === 'internal'
  })

beforeEach(() => {
  ;(window as unknown as { dataLayer?: unknown[] }).dataLayer = undefined
  localStorage.clear()
})

it('runs on localhost in this suite', () => {
  expect(location.hostname).toBe('localhost')
})

it('the static page loader marks localhost traffic as internal', async () => {
  const { loaderCode } = await load()
  document.body.innerHTML = '<div id="ffc-cookie-notice"></div>'
  window.eval(loaderCode('GTM-TEST123'))
  expect(layer()).toContainEqual({ traffic_type: 'internal' })
  expect(setsInternal()).toBe(true)
})

it('the consent bootstrap marks localhost traffic as internal', () => {
  window.eval(CONSENT_MODE_BOOTSTRAP)
  expect(layer()).toContainEqual({ traffic_type: 'internal' })
  expect(setsInternal()).toBe(true)
})
