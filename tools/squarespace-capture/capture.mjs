// Rendered-snapshot capture of a Squarespace site.
// Usage: node capture.mjs <origin> <outDir> <path> [<path> ...]
// Loads each page in Chromium, scrolls to trigger lazy loads, records every
// response body, then writes the rendered DOM with scripts removed and every
// captured URL rewritten to a local file under /_site-assets/.
import { createRequire } from 'node:module'
import { mkdir, writeFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { join, dirname, extname } from 'node:path'
const { chromium } = createRequire(import.meta.url)('playwright')

const [origin, outDir, ...paths] = process.argv.slice(2)
const ASSET_DIR = '_site-assets'
const assets = new Map() // absolute URL -> local path (site-relative, leading /)
const bodies = new Map() // local path -> Buffer
const failed = []

const EXT = {
  'text/css': '.css',
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/gif': '.gif',
  'image/webp': '.webp',
  'image/svg+xml': '.svg',
  'image/avif': '.avif',
  'font/woff2': '.woff2',
  'font/woff': '.woff',
  'application/font-woff': '.woff',
  'font/ttf': '.ttf',
  'font/otf': '.otf',
  'application/pdf': '.pdf',
}

function localFor(url, ctype) {
  const u = new URL(url)
  const base = (u.pathname.split('/').pop() || 'file').replace(/[^A-Za-z0-9._-]/g, '_').slice(-60)
  let ext = extname(base).toLowerCase()
  const want = EXT[(ctype || '').split(';')[0].trim()]
  if (want && ext !== want) ext = want
  const stem = base.replace(/\.[^.]+$/, '') || 'file'
  const h = createHash('sha1').update(url).digest('hex').slice(0, 10)
  return `/${ASSET_DIR}/${u.hostname}/${stem}-${h}${ext}`
}

const keep = (ctype) =>
  /^(text\/css|image\/|font\/|application\/(font|x-font|pdf|octet-stream))/.test(ctype || '')

const browser = await chromium.launch()
const ctx = await browser.newContext({
  viewport: { width: 1440, height: 1000 },
  deviceScaleFactor: 1,
})
const pages = {}

for (const p of paths) {
  const page = await ctx.newPage()
  page.on('response', async (r) => {
    const url = r.url()
    if (!/^https?:/.test(url) || assets.has(url)) return
    const ct = r.headers()['content-type'] || ''
    if (!keep(ct) || r.status() >= 400) return
    try {
      const b = await r.body()
      const lp = localFor(url, ct)
      assets.set(url, lp)
      bodies.set(lp, b)
    } catch (e) {
      failed.push(`${url} ${e.message}`)
    }
  })
  const resp = await page.goto(origin + p, { waitUntil: 'networkidle', timeout: 90000 })
  const status = resp ? resp.status() : 0
  // Scroll slowly so lazy images and sections load.
  await page.evaluate(async () => {
    for (let y = 0; y < document.body.scrollHeight; y += 500) {
      window.scrollTo(0, y)
      await new Promise((r) => setTimeout(r, 250))
    }
    window.scrollTo(0, 0)
  })
  await page.waitForLoadState('networkidle').catch(() => {})
  await page.waitForTimeout(1500)
  const html = await page.evaluate(() => {
    // Freeze what JS decided: current image src, inline styles stay as-is.
    document.querySelectorAll('img').forEach((img) => {
      if (img.currentSrc) img.setAttribute('src', img.currentSrc)
      img.removeAttribute('srcset')
      img.removeAttribute('sizes')
      img.removeAttribute('loading')
      img.style.opacity = ''
    })
    document.querySelectorAll('picture source').forEach((n) => n.remove())
    document
      .querySelectorAll(
        'script, noscript, link[rel=preload], link[rel=preconnect], link[rel=dns-prefetch], link[rel=modulepreload]'
      )
      .forEach((n) => n.remove())
    return '<!doctype html>\n' + document.documentElement.outerHTML
  })
  pages[p] = { html, status, title: await page.title() }
  console.error(`[capture] ${p} ${status} ${pages[p].title}`)
  await page.close()
}
await browser.close()

// Fetch url(...) references inside captured CSS that the browser never requested
// (fonts for unused weights, background images for other breakpoints).
async function fetchMissing(url) {
  if (assets.has(url)) return assets.get(url)
  try {
    const r = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 Chrome/131.0' } })
    if (!r.ok) {
      failed.push(`${url} HTTP ${r.status}`)
      return null
    }
    const ct = r.headers.get('content-type') || ''
    const lp = localFor(url, ct)
    assets.set(url, lp)
    bodies.set(lp, Buffer.from(await r.arrayBuffer()))
    return lp
  } catch (e) {
    failed.push(`${url} ${e.message}`)
    return null
  }
}

const cssUrl = /url\(\s*(['"]?)([^'")]+)\1\s*\)/g
for (const [url, lp] of [...assets]) {
  if (!lp.endsWith('.css')) continue
  let css = bodies.get(lp).toString('utf8')
  const refs = new Set()
  for (const m of css.matchAll(cssUrl)) if (!m[2].startsWith('data:')) refs.add(m[2])
  for (const ref of refs) {
    let abs
    try {
      abs = new URL(ref, url).href
    } catch {
      continue
    }
    const target = await fetchMissing(abs)
    if (target) css = css.split(ref).join(target)
  }
  bodies.set(lp, Buffer.from(css))
}

function rewrite(html) {
  // Longest URLs first so a prefix never clobbers a longer match.
  const urls = [...assets.keys()].sort((a, b) => b.length - a.length)
  let out = html
  for (const u of urls) {
    const lp = assets.get(u)
    out = out.split(u).join(lp).split(u.replace(/&/g, '&amp;')).join(lp)
  }
  return out
}

const SQS = /(^|\.)(squarespace\.com|squarespace-cdn\.com|sqspcdn\.com)$/i
const isSqs = (v) => {
  try {
    return SQS.test(new URL(v).hostname)
  } catch {
    return false
  }
}
async function fixAttrs(html, pageUrl) {
  const attr = /\s([a-zA-Z_:][-a-zA-Z0-9_:.]*)="([^"]*)"/g
  const jobs = []
  for (const m of html.matchAll(attr)) jobs.push(m)
  const repl = new Map()
  for (const m of jobs) {
    const [whole, name, raw] = m
    const val = raw.replace(/&amp;/g, '&')
    const lname = name.toLowerCase()
    if (lname.startsWith('data-') && /squarespace|sqspcdn/i.test(val)) {
      repl.set(whole, '')
      continue
    }
    if (['href', 'xlink:href', 'src'].includes(lname) && /^\/universal\//.test(val)) {
      const path = val.split('#')[0]
      if (!bodies.has(path)) {
        const r = await fetch(origin + path)
        if (r.ok) bodies.set(path, Buffer.from(await r.arrayBuffer()))
        else failed.push(`${path} HTTP ${r.status}`)
      }
      continue
    }
    if (['src', 'href', 'poster', 'content'].includes(lname) && /^(https?:)?\/\//.test(val)) {
      let abs
      try {
        abs = new URL(val, pageUrl).href
      } catch {
        continue
      }
      if (!isSqs(abs)) continue
      if (
        lname === 'href' &&
        !/\.(css|ico|png|jpe?g|gif|svg|webp|pdf|woff2?)(\?|$)|format=|favicon/i.test(abs)
      )
        continue
      const lp = await fetchMissing(abs)
      if (lp) repl.set(whole, ` ${name}="${lp}"`)
    }
    if (lname === 'style' && /url\(/.test(val)) {
      let v = val
      for (const mm of [...v.matchAll(cssUrl)]) {
        const ref = mm[2]
        if (!/^(https?:)?\/\//.test(ref)) continue
        const lp = await fetchMissing(new URL(ref, pageUrl).href)
        if (lp) v = v.split(ref).join(lp)
      }
      repl.set(whole, ` ${name}="${v.replace(/&/g, '&amp;').replace(/"/g, '&quot;')}"`)
    }
  }
  let out = html
  for (const [a, b] of repl) out = out.split(a).join(b)
  return out
}

for (const [p, { html }] of Object.entries(pages)) {
  let h = rewrite(html)
  h = await fixAttrs(h, origin + p)
  h = rewrite(h)
  const file = p === '/' ? 'index.html' : `${p.replace(/^\//, '').replace(/\/$/, '')}/index.html`
  await mkdir(join(outDir, dirname(file)), { recursive: true })
  await writeFile(join(outDir, file), h)
}
for (const [lp, b] of bodies) {
  await mkdir(join(outDir, dirname(lp)), { recursive: true })
  await writeFile(join(outDir, lp), b)
}
const redirects = JSON.parse(process.env.REDIRECTS || '{}')
for (const [from, to] of Object.entries(redirects)) {
  const file = join(outDir, from.replace(/^\//, ''), 'index.html')
  await mkdir(dirname(file), { recursive: true })
  await writeFile(
    file,
    `<!doctype html><meta charset="utf-8"><title>Redirecting</title><meta http-equiv="refresh" content="0; url=${to}"><link rel="canonical" href="${to}"><a href="${to}">Continue</a>`
  )
}
const report = {
  pages: Object.fromEntries(
    Object.entries(pages).map(([k, v]) => [k, { status: v.status, title: v.title }])
  ),
  assets: assets.size,
  failed,
}
await writeFile(join(outDir, 'capture-report.json'), JSON.stringify(report, null, 2))
console.log(
  JSON.stringify({ pages: Object.keys(pages).length, assets: assets.size, failed: failed.length })
)
