import { expect, test } from '@playwright/test'

/**
 * M0 browser smoke — app boots and landing route renders.
 * Editor save/reload workflows are added after document-fidelity work (M1+).
 */
test('landing page loads', async ({ page }) => {
  await page.goto('/')
  await expect(page).toHaveTitle(/reverse/i)
})
