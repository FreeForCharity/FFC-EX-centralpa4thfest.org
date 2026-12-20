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

const ZEFFY_LINKS: [string, string][] = [
  ['/firecracker-car-show/', '2027-centennial-cruise-in-car-show'],
  ['/fireworks/', 'centennial-vip-fireworks-viewing-july-4--2027'],
  ['/fireworks/', '100-for-100-light-up-the-centennial'],
  ['/sponsorship/', 'sponsor-the-2027-centennial-4th-fest'],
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
