import { expect, test } from '@playwright/test'

// Runs against the full stack (docker compose up) at E2E_BASE_URL, default http://localhost:8080.
test('visitor can shorten a link and follow it', async ({ page, request }) => {
  await page.goto('/')
  await page.getByRole('textbox').first().fill('https://example.com/e2e-' + Date.now())
  await page.getByRole('button', { name: /Rút gọn|Shorten/ }).click()
  const short = page.locator('a.font-mono').first()
  await expect(short).toBeVisible()
  const href = await short.getAttribute('href')
  // Follow the short path on the gateway under test (SHORT_URL may point at a different public domain).
  const res = await request.get(new URL(href!).pathname, { maxRedirects: 0 })
  expect(res.status()).toBe(302)
  expect(res.headers().location).toContain('example.com/e2e-')
})

test('user can register, create a link and see it in the dashboard', async ({ page }) => {
  const email = `e2e-${Date.now()}@test.vn`
  await page.goto('/register')
  await page.locator('#displayName').fill('E2E Tester')
  await page.locator('#email').fill(email)
  await page.locator('#password').fill('matkhau123')
  await page.locator('form button[type=submit]').click()
  await expect(page).toHaveURL(/dashboard/)

  await page.getByRole('button', { name: /Tạo link mới|New link/ }).first().click()
  await page.locator('#url').fill('https://example.com/from-dashboard')
  await page.locator('#title').fill('Link kiểm thử')
  await page.locator('form button[type=submit]').click()
  await expect(page.getByText(/Link đã sẵn sàng|Your link is ready/).first()).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByText('Link kiểm thử').locator('visible=true').first()).toBeVisible()
})
