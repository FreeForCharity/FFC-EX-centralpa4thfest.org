import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { render } from '@testing-library/react'
import { siteConfig } from '@/lib/site.config'
import ContactDetails from '@/components/policy/ContactDetails'

/**
 * The cloned pages in public/ carry their own footer. Every one of them that
 * has that footer must state the charity's legal name exactly as registered
 * (issue #104) and the Pennsylvania solicitation disclosure verbatim
 * (10 P.S. 162.13(c)), because every page links to the donation form.
 */

const PUBLIC_DIR = join(process.cwd(), 'public')

function footerPages(): string[] {
  const pages: string[] = []
  const walk = (dir: string) => {
    for (const entry of readdirSync(dir)) {
      const full = join(dir, entry)
      if (statSync(full).isDirectory()) walk(full)
      else if (entry === 'index.html') {
        const html = readFileSync(full, 'utf8')
        // Redirect stubs have no footer; real pages carry the EIN line.
        if (html.includes(siteConfig.ein)) pages.push(full)
      }
    }
  }
  walk(PUBLIC_DIR)
  return pages
}

describe('cloned page footers', () => {
  const pages = footerPages()

  it('finds the footer pages', () => {
    expect(pages.length).toBeGreaterThan(10)
  })

  it.each(pages.map((p) => [p.replace(PUBLIC_DIR, '')]))(
    '%s uses the registered legal name and the PA disclosure',
    (rel) => {
      const html = readFileSync(join(PUBLIC_DIR, rel), 'utf8')
      expect(html).toContain(siteConfig.legalName)
      expect(html).not.toMatch(/Fourth of July Inc/i)
      expect(html).not.toMatch(/501c\(?3\)?/i)
      for (const disclosure of siteConfig.solicitationDisclosures ?? []) {
        expect(html).toContain(disclosure)
      }
    }
  )
})

describe('policy contact details', () => {
  it('pairs the public name with the legal name', () => {
    const { container } = render(<ContactDetails />)
    if (siteConfig.legalName && siteConfig.legalName !== siteConfig.name) {
      expect(container.textContent).toContain(`${siteConfig.name} (${siteConfig.legalName})`)
    }
  })
})
