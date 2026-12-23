import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const load = () => import('../../scripts/ffc-wrap-policy-pages.mjs')

const SHELL =
  '<html><head><title>Home</title><link rel="canonical" href="https://example.org/">' +
  '<meta name="robots" content="index"><link rel="stylesheet" href="./_site-assets/a.css"></head>' +
  '<body><header><a href="./contact/">Contact</a></header><main><p>Home text</p></main>' +
  '<footer><img src="_site-assets/logo.png"></footer></body></html>'

const notFound = (base = '') =>
  '<html><head><title>Page Not Found</title><link rel="canonical" href="https://example.org/">' +
  `<script src="${base}/_next/static/x.js"></script></head>` +
  `<body><main class="x"><h1>We can't find that page</h1><a href="${base}/">Home page</a></main>` +
  '<footer>Awaiting information from the charity</footer></body></html>'

describe('wrapNotFoundPage', () => {
  it('keeps the message and uses the site header and footer', async () => {
    const { wrapNotFoundPage } = await load()
    const html = wrapNotFoundPage(SHELL, notFound())!

    expect(html).toContain("We can't find that page")
    expect(html).toContain('<title>Page Not Found</title>')
    expect(html).not.toContain('Home text')
    expect(html).not.toContain('Awaiting information')
  })

  it('links from the site root, because it is served at any depth', async () => {
    const { wrapNotFoundPage } = await load()
    const html = wrapNotFoundPage(SHELL, notFound())!

    expect(html).toContain('href="/./contact/"')
    expect(html).toContain('href="/./_site-assets/a.css"')
    expect(html).toContain('src="/_site-assets/logo.png"')
    expect(wrapNotFoundPage(SHELL, notFound('/repo'))).toContain(
      'src="/repo/_site-assets/logo.png"'
    )
  })

  it('stays out of search results and claims no canonical address', async () => {
    const { wrapNotFoundPage } = await load()
    const html = wrapNotFoundPage(SHELL, notFound())!

    expect(html.match(/name="robots"/g)).toHaveLength(1)
    expect(html).toContain('content="noindex, nofollow"')
    expect(html).not.toContain('rel="canonical"')
  })

  it('leaves a page that Next.js did not build alone', async () => {
    const { wrapNotFoundPage } = await load()

    expect(wrapNotFoundPage(SHELL, '<main>Own page</main>')).toBeNull()
  })
})

describe('wrapPolicyPages', () => {
  it('wraps 404.html once', async () => {
    const { wrapPolicyPages } = await load()
    const dir = mkdtempSync(join(tmpdir(), 'wrap-'))
    try {
      writeFileSync(join(dir, 'index.html'), SHELL)
      writeFileSync(join(dir, '404.html'), notFound())

      expect(wrapPolicyPages(dir)).toEqual(['404'])
      expect(readFileSync(join(dir, '404.html'), 'utf8')).toContain('id="ffc-policy-content"')
      expect(wrapPolicyPages(dir)).toEqual([])
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })
})
