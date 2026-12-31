import { test, expect } from '@playwright/test'

// Parts of the copied Squarespace pages that need FFC's own scripts to work.

for (const path of ['/firecracker-4k/', '/firecracker-car-show/']) {
  test(`FAQ answers open and close on ${path}`, async ({ page }) => {
    await page.goto(path)
    const question = page.locator('.accordion-item__click-target').first()
    const answer = page.locator('.accordion-item__dropdown').first()
    await expect(answer).toBeHidden()
    await question.click()
    await expect(question).toHaveAttribute('aria-expanded', 'true')
    await expect(answer).toBeVisible()
    await question.click()
    await expect(question).toHaveAttribute('aria-expanded', 'false')
    await expect(answer).toBeHidden()
  })
}

test('cookie notice Accept button is readable', async ({ page }) => {
  await page.goto('/parade/')
  const accept = page.locator('[data-ffc-consent="accept"]')
  const colors = await accept.evaluate((el) => {
    const s = getComputedStyle(el)
    return [s.backgroundColor, s.color]
  })
  expect(colors[0]).not.toEqual(colors[1])
})

test('old 2027 sponsorship address sends visitors to /sponsorship/', async ({ page }) => {
  await page.goto('/2027-sponsorship-packages/')
  await expect(page).toHaveURL(/\/sponsorship\/$/)
})

// Old Squarespace addresses that still got traffic in 2024-26 (#129).
const OLD_ADDRESSES: [string, RegExp][] = [
  ['/events-schedule/', /\/$/],
  ['/events-schedule/zip-line/', /\/celebrations\/$/],
  ['/faq/', /\/$/],
  ['/store/p/first-annual-firecracker-car-show/', /\/firecracker-car-show\/$/],
]

for (const [from, to] of OLD_ADDRESSES) {
  test(`old address ${from} redirects`, async ({ page }) => {
    await page.goto(from)
    await expect(page).toHaveURL(to)
    await expect(page.locator('#ffc-cookie-notice')).toHaveCount(1)
  })
}

test('home page describes the charity and the July 4, 2027 event for search engines', async ({
  page,
}) => {
  await page.goto('/')
  const raw = await page.locator('script#ffc-jsonld').textContent()
  const graph = JSON.parse(raw ?? '{}')['@graph'] as { '@type': string; startDate?: string }[]
  expect(graph.map((g) => g['@type'])).toEqual(['NGO', 'WebSite', 'Event'])
  expect(graph[2].startDate).toBe('2027-07-04')
})

const ZEFFY_LINKS: [string, string][] = [
  ['/firecracker-car-show/', '2027-centennial-cruise-in-car-show'],
  ['/fireworks/', 'centennial-vip-fireworks-viewing-july-4--2027'],
  ['/fireworks/', '100-for-100-light-up-the-centennial'],
  ['/sponsorship/', 'sponsor-the-2027-centennial-4th-fest'],
  ['/sponsorship/', 'tech-enablement'],
  ['/sponsorship/', 'friends-of-4th-fest-membership'],
  ['/sponsorship/', '4th-fest-centennial-shop'],
  ['/celebrations/', '2027-vendor-and-food-booths'],
  ['/celebrations/', 'centennial-online-auction'],
  ['/', '4th-fest-centennial-shop'],
  ['/', 'friends-of-4th-fest-membership'],
]

for (const [path, slug] of ZEFFY_LINKS) {
  test(`${path} links the Zeffy campaign ${slug}`, async ({ page }) => {
    await page.goto(path)
    await expect(
      page.locator(`a[href*="zeffy.com/en-US/"][href*="${slug}"]`).first()
    ).toBeAttached()
  })
}

// Every level and opportunity has its own button. The sponsor form can't open at
// one option, so those share a link; the tech form's links carry the amount.
const SPONSOR_FORM = /zeffy\.com\/en-US\/ticketing\/sponsor-the-2027-centennial-4th-fest$/
const TECH_FORM = 'zeffy\\.com/en-US/donation-form/tech-enablement\\?amount='
const SPONSOR_BUTTONS: [string, RegExp][] = [
  ['Become a Keystone Partner', SPONSOR_FORM],
  ['Become a Heritage Leader', SPONSOR_FORM],
  ['Become a Valley Champion', SPONSOR_FORM],
  ['Become a Community Pioneer', SPONSOR_FORM],
  ['Become a Great Neighbor', SPONSOR_FORM],
  ['Become the Presenting Tech Partner', new RegExp(`${TECH_FORM}10000$`)],
  ['Become a Website & Kiosk Partner', new RegExp(`${TECH_FORM}5000$`)],
  ['Become a Newsletter & Digital Partner', new RegExp(`${TECH_FORM}2500$`)],
  ['Become a Tech Crew Partner', new RegExp(`${TECH_FORM}500$`)],
  ['Sponsor an admin', new RegExp(`${TECH_FORM}500$`)],
  ['Sponsor the Grand Finale', SPONSOR_FORM],
  ['Sponsor a firework shell', SPONSOR_FORM],
  ['Present the 4K', SPONSOR_FORM],
  ['Sponsor the 4K pace car', SPONSOR_FORM],
  ['Sponsor the 4K handouts', SPONSOR_FORM],
  ['Become a 4K event sponsor', SPONSOR_FORM],
  ['Present the car show', SPONSOR_FORM],
  ['Support the car show', SPONSOR_FORM],
  ['Sponsor the VIP viewing area', SPONSOR_FORM],
  ['Sponsor the celebrations', SPONSOR_FORM],
  ['Support the volunteers', SPONSOR_FORM],
  ['See parade sponsorships', /freedomrisingusa\.org\/parade-brief$/],
]

test('/sponsorship/ has a working button for every sponsor level', async ({ page }) => {
  await page.goto('/sponsorship/')
  for (const [name, href] of SPONSOR_BUTTONS) {
    // The first section also has a jump link named "Sponsor an admin".
    const link = page.locator('a[data-ffc="sponsor-level"]').getByText(name, { exact: true })
    await expect(link).toBeVisible()
    await expect(link).toHaveAttribute('href', href)
  }
  await expect(page.locator('a[href*="sweepstakes"]')).toHaveCount(0)
})

// Zeffy's own pop-up had no Close button, so Donate uses ours (issue 195).
test.describe('Donate window', () => {
  for (const address of ['/', '/privacy-policy/', '/contact/']) {
    test(`opens and closes on ${address} on a phone`, async ({ page }) => {
      await page.route('https://www.zeffy.com/**', (route) =>
        route.fulfill({ contentType: 'text/html', body: 'form' })
      )
      await page.setViewportSize({ width: 390, height: 800 })
      await page.goto(address)
      await page.locator('footer a[data-zeffy-popup="Donate"]').click()
      const dialog = page.getByRole('dialog', { name: 'Donate' })
      await expect(dialog.locator('iframe')).toHaveAttribute(
        'src',
        'https://www.zeffy.com/embed/donation-form/donate-to-make-4th-fest-happen?modal=true'
      )
      await dialog.getByRole('button', { name: 'Close' }).click()
      await expect(dialog).toHaveCount(0)
      await expect(page.locator('footer a[data-zeffy-popup="Donate"]')).toBeFocused()
    })
  }
})

// Zeffy blocks automated browsers, so a stand-in page answers for its form.
test.describe('sponsor pop-up', () => {
  test.beforeEach(async ({ page }) => {
    await page.route('https://www.zeffy.com/**', (route) =>
      route.fulfill({
        contentType: 'text/html',
        body: `<button onpointermove="this.dataset.ready = 'yes'" onclick="parent.postMessage({ id: 'zeffy-iframe', close: true }, '*')">Done</button>`,
      })
    )
    await page.goto('/sponsorship/')
  })

  for (const width of [1300, 390]) {
    test(`opens the form over the page and closes at ${width}px`, async ({ page, context }) => {
      await page.setViewportSize({ width, height: 800 })
      const button = page.getByRole('link', { name: 'Become a Tech Crew Partner' })
      const dialog = page.getByRole('dialog', { name: 'Tech Crew Partner' })
      const frame = dialog.locator('iframe')

      await button.click()
      await expect(dialog).toContainText('check that the form says yearly before you pay')
      await expect(frame).toHaveAttribute(
        'src',
        'https://www.zeffy.com/embed/donation-form/tech-enablement?amount=500&modal=true'
      )
      await expect(dialog.getByRole('link', { name: 'new tab' })).toHaveAttribute(
        'href',
        new RegExp(`${TECH_FORM}500$`)
      )
      const box = await dialog.boundingBox()
      expect(box!.x).toBeGreaterThanOrEqual(0)
      expect(box!.x + box!.width).toBeLessThanOrEqual(width)
      expect(box!.y + box!.height).toBeLessThanOrEqual(800)

      await dialog.getByRole('button', { name: 'Close' }).click()
      await expect(dialog).toHaveCount(0)
      await expect(button).toBeFocused()

      await button.click()
      await page.keyboard.press('Escape')
      await expect(dialog).toHaveCount(0)

      await button.click()
      const done = frame.contentFrame().getByRole('button', { name: 'Done' })
      // For a moment after a frame from another site appears, Chromium gives mouse
      // events to the page around it. Wait until the form gets them, then click once.
      await expect(async () => {
        await done.hover()
        await expect(done).toHaveAttribute('data-ready', 'yes', { timeout: 200 })
      }).toPass({ timeout: 5000 })
      await done.click()
      await expect(dialog).toHaveCount(0)
      expect(context.pages()).toHaveLength(1)
    })
  }

  // These names must match the options in the Zeffy sponsor form.
  for (const [button, option] of [
    ['Become a Heritage Leader', 'Heritage Leader sponsor'],
    ['Sponsor a firework shell', 'Firework Shell sponsor'],
    ['Present the 4K', 'Firecracker 4K Presenting Sponsor'],
    ['Sponsor the 4K pace car', 'Firecracker 4K Pace Car Sponsor'],
    ['Sponsor the 4K handouts', 'Firecracker 4K Race Handouts Sponsor'],
    ['Become a 4K event sponsor', 'Firecracker 4K Event Sponsor'],
    ['Present the car show', 'Car Show Presenting Sponsor'],
    ['Support the car show', 'Car Show Event Supporter'],
    ['Sponsor the celebrations', 'Celebrations and Entertainment Sponsor'],
  ]) {
    test(`says to pick ${option} in the sponsor form`, async ({ page }) => {
      await page.getByRole('link', { name: button, exact: true }).click()
      const dialog = page.locator('dialog.ffc-zeffy')
      await expect(dialog).toContainText(`pick “${option}.”`)
      await expect(dialog.locator('iframe')).toHaveAttribute(
        'src',
        'https://www.zeffy.com/embed/ticketing/sponsor-the-2027-centennial-4th-fest?modal=true'
      )
    })
  }
})

test('the yearly cost of one admin adds up', async ({ page }) => {
  await page.goto('/sponsorship/')
  const dollars = (texts: string[]) => texts.map((t) => Number(t.replace('$', '')))
  const table = page.locator('#centennial-tech-partners table')
  const costs = dollars(await table.locator('tbody td').allTextContents())
  const [total] = dollars(await table.locator('tfoot td').allTextContents())
  expect(costs.reduce((a, b) => a + b, 0)).toBe(total)
})

test('sponsor form checks its fields, then offers the answers by email and to copy', async ({
  page,
}) => {
  await page.goto('/sponsorship/')
  const form = page.locator('form.react-form-contents')
  const note = page.locator('.ffc-form-note')
  await form.getByRole('button', { name: 'Submit' }).click()
  await expect(note).toHaveText('Please fill in: Organization / Business Name.')
  await expect(note).toBeInViewport()

  const company = form.getByLabel('Organization / Business Name')
  await expect(company).toHaveCSS('background-color', 'rgb(255, 255, 255)')
  await expect(company).toHaveCSS('color', 'rgb(17, 17, 17)')
  await company.fill('Test Company')
  await form.getByLabel('First Name').fill('Test')
  await form.getByLabel('Last Name').fill('Person')
  await form.getByLabel('Email').fill('test@example.com')
  await form.getByLabel('Car Show').check()
  await form.getByRole('button', { name: 'Submit' }).click()
  await expect(note).toContainText('One more step')
  await expect(note.getByRole('link', { name: 'Try again' })).toHaveAttribute(
    'href',
    /^mailto:sponsors@centralpa4thfest\.org\?subject=/
  )
  await expect(note.getByLabel('Your answers')).toHaveValue(/Test Company[\s\S]*Car Show/)
})

test('the newsletter button opens the Zeffy sign-up form, with no email box before it', async ({
  page,
  context,
}) => {
  await context.route(/zeffy\.com/, (route) => route.fulfill({ body: 'Zeffy' }))
  await page.goto('/')
  await expect(page.locator('.newsletter-form')).toHaveCount(2)
  await expect(page.locator('.newsletter-form input')).toHaveCount(0)
  const form = page.locator('footer form.newsletter-form')
  const opened = context.waitForEvent('page')
  await form.getByRole('button', { name: 'Sign Up' }).click()
  await expect(await opened).toHaveURL(/zeffy\.com\/en-US\/newsletter-form\//)
  await expect(form.locator('.ffc-form-note')).toContainText('opens in a new tab')
})

test('newsletter buttons sit in the middle of their form', async ({ page }) => {
  for (const width of [390, 768, 1280]) {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/')
    const off = await page.locator('.newsletter-form').evaluateAll((forms) =>
      forms.map((form) => {
        const f = form.getBoundingClientRect()
        const b = form.querySelector('button')!.getBoundingClientRect()
        return Math.round(Math.abs(f.left + f.width / 2 - (b.left + b.width / 2)))
      })
    )
    for (const gap of off) expect(gap, `${width}px wide`).toBeLessThanOrEqual(4)
  }
})

test('/donate/ goes to the Zeffy donation form', async ({ page }) => {
  await page.route(/zeffy\.com/, (route) => route.fulfill({ body: 'Zeffy' }))
  await page.goto('/donate/')
  await expect(page).toHaveURL(/zeffy\.com\/en-US\/donation-form\/donate-to-make-4th-fest-happen$/)
})

test('the moving Fireworks title holds still after five seconds', async ({ page }) => {
  await page.goto('/fireworks/')
  const track = page.locator('.ffc-marquee-track')
  await expect(track).toHaveCSS('animation-play-state', 'running')
  await expect(track).toHaveCSS('animation-play-state', 'paused', { timeout: 8000 })
})

test('a printed page has dark text and the FAQ answers', async ({ page }) => {
  await page.emulateMedia({ media: 'print' })
  await page.goto('/sponsorship/')
  await expect(page.getByRole('heading', { name: 'Become a Sponsor' })).toHaveCSS(
    'color',
    'rgb(0, 0, 0)'
  )
  await page.goto('/firecracker-4k/')
  await expect(page.getByText('All proceeds from the race')).toBeVisible()
})

test.describe('without scripts', () => {
  test.use({ javaScriptEnabled: false })
  test('the FAQ answers are shown', async ({ page }) => {
    await page.goto('/firecracker-4k/')
    await expect(page.getByText('All proceeds from the race')).toBeVisible()
  })
})

// Each word in the top menu opens a page, and its arrow still opens the list.
const MENU_WORDS: [string, string, string][] = [
  ['Events', '/events/', 'Firecracker 4K'],
  ['Sponsor', '/sponsorship/', 'Proud American Fund'],
  ['About', '/about/', 'Contact'],
]

for (const [word, address, child] of MENU_WORDS) {
  test(`menu word ${word} opens ${address}`, async ({ page }) => {
    await page.setViewportSize({ width: 1300, height: 800 })
    await page.goto('/parade/')
    const menu = page.locator('nav.header-nav-list:visible')
    const inList = menu.getByRole('link', { name: child, exact: true })
    const arrow = menu.getByRole('button', { name: `Show ${word} pages` })
    await expect(inList).toBeHidden()
    await arrow.press('Enter')
    await expect(arrow).toHaveAttribute('aria-expanded', 'true')
    await expect(inList).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(inList).toBeHidden()
    await menu.getByRole('link', { name: word, exact: true }).click()
    await expect(page).toHaveURL(new RegExp(`${address}$`))
  })

  test(`phone menu word ${word} opens ${address}`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 800 })
    await page.goto('/parade/')
    await page.locator('.header-burger-btn:visible').click()
    const menu = page.locator('.header-menu')
    await menu.getByRole('link', { name: `Show ${word} pages` }).click()
    await expect(menu.getByRole('link', { name: child, exact: true })).toBeInViewport()
    await menu.locator('.header-menu-nav-folder--active').getByText('Back').click()
    await menu.getByRole('link', { name: word, exact: true }).click()
    await expect(page).toHaveURL(new RegExp(`${address}$`))
  })
}

for (const [address, folder] of [
  ['/events/', 'events'],
  ['/about/', 'about'],
]) {
  test(`${address} links every page in its menu list`, async ({ page }) => {
    await page.goto(address)
    const list = page.locator('nav.header-nav-list').first().locator(`#${folder} a`)
    const hrefs = await list.evaluateAll((links) => links.map((a) => a.getAttribute('href')))
    expect(hrefs.length).toBeGreaterThan(1)
    for (const href of hrefs) {
      await expect(page.locator(`.ffc-section-cards a[href="${href}"]`)).toHaveCount(1)
    }
  })
}

test('phone menu folders work with the keyboard', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 })
  await page.goto('/')
  await page.locator('.header-burger-btn:visible').press('Enter')
  const events = page.locator('.header-menu a[data-folder-id="/events"]')
  // press() does not wait: a key sent before the menu shows goes to the menu
  // button, which still has focus, and closes the menu again.
  await expect(events).toBeVisible()
  await events.press('Enter')
  const folder = page.locator('.header-menu-nav-folder[data-folder="/events"]')
  await expect(folder.getByRole('link', { name: 'Back' })).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(folder.getByRole('link', { name: 'Firecracker 4K' })).toBeFocused()
  await folder.getByRole('link', { name: 'Back' }).press('Enter')
  await expect(events).toBeFocused()
})

for (const width of [1150, 1300, 1440, 1600]) {
  test(`footer sign-up button stays clear of the legal text at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/contact/')
    const legal = page.locator('footer').getByText('is the public name of').first()
    const button = page.locator('footer').getByRole('button', { name: 'Sign Up' })
    const text = await legal.boundingBox()
    const spot = await button.boundingBox()
    expect(text!.x + text!.width).toBeLessThanOrEqual(spot!.x + 1)
  })
}

test('the phone menu closes when a tablet is turned sideways', async ({ page }) => {
  await page.setViewportSize({ width: 767, height: 1100 })
  await page.goto('/')
  await page.locator('.header-burger-btn:visible').click()
  await expect(page.locator('body')).toHaveClass(/header--menu-open/)
  await expect(page.locator('main')).toHaveAttribute('inert', '')
  await page.setViewportSize({ width: 1280, height: 800 })
  await expect(page.locator('body')).not.toHaveClass(/header--menu-open/)
  await expect(page.locator('main')).not.toHaveAttribute('inert', '')
})

test('Escape closes the Donate window and leaves the phone menu open behind it', async ({
  page,
}) => {
  await page.route(/zeffy\.com/, (route) => route.abort())
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  await page.locator('.header-burger-btn:visible').click()
  await page.locator('.header-menu a[data-zeffy-popup]:visible').first().click()
  await expect(page.locator('dialog[open]')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.locator('dialog[open]')).toHaveCount(0)
  await expect(page.locator('body')).toHaveClass(/header--menu-open/)
})

test('the sponsor form email box autofills an email', async ({ page }) => {
  await page.goto('/sponsorship/')
  await expect(page.locator('main form input[type="email"]').first()).toHaveAttribute(
    'autocomplete',
    'email'
  )
})

test('contact page gives each team its 4th Fest address', async ({ page }) => {
  await page.goto('/contact/')
  for (const team of ['sponsors', 'volunteer', '4k', 'parade', 'carshow', 'info']) {
    await expect(
      page.locator(`main a[href="mailto:${team}@centralpa4thfest.org"]`).first()
    ).toBeVisible()
  }
  await expect(page.locator('a[href*="@gmail.com"]')).toHaveCount(0)
})

// Long words in headings used to split in the middle ("ACKNOWLEDGEMENT / S").
for (const [path, word] of [
  ['/security-acknowledgements/', 'Acknowledgements'],
  ['/sponsorship/', 'centralpa4thfest.org'],
]) {
  test(`heading keeps "${word}" on one line on ${path}`, async ({ page }) => {
    for (const width of [320, 360, 390, 768, 1262, 1440, 1920]) {
      await page.setViewportSize({ width, height: 900 })
      await page.goto(path)
      const lines = await page.evaluate((text) => {
        for (const heading of document.querySelectorAll('h1, h3')) {
          const walker = document.createTreeWalker(heading, NodeFilter.SHOW_TEXT)
          while (walker.nextNode()) {
            const node = walker.currentNode as Text
            const at = node.data.indexOf(text)
            if (at < 0) continue
            const range = document.createRange()
            range.setStart(node, at)
            range.setEnd(node, at + text.length)
            return new Set([...range.getClientRects()].map((r) => Math.round(r.top))).size
          }
        }
        return 0
      }, word)
      expect(lines, `${width}px wide`).toBe(1)
    }
  })
}

// The date and place added to three pages (#222) must not push text over its neighbors.
for (const path of ['/', '/fireworks/', '/parade/']) {
  test(`date and venue show on ${path} without covering anything`, async ({ page }) => {
    for (const width of [360, 768, 1280]) {
      await page.setViewportSize({ width, height: 900 })
      await page.goto(path)
      const venue = page.locator('[data-ffc="venue"]')
      await expect(venue).toBeVisible()
      await expect(venue).toContainText('Medlar Field')
      const overlaps = await venue.evaluate((el) => {
        const block = el.closest('.fe-block')!
        const text = el.closest('.sqs-html-content')!.getBoundingClientRect()
        return [...block.parentElement!.children].filter((other) => {
          if (other === block || !other.querySelector('.sqs-html-content, .sqs-block-button'))
            return false
          const r = other.getBoundingClientRect()
          return (
            r.top < text.bottom - 1 &&
            r.bottom > text.top + 1 &&
            r.left < text.right - 1 &&
            r.right > text.left + 1
          )
        }).length
      })
      expect(overlaps, `${width}px wide`).toBe(0)
    }
  })
}
