import { expect, test } from '@playwright/test'

/**
 * Sprint Task 6 — real editor workflow:
 * create → edit → save → reload → modify → undo → redo → export
 */
test.describe('editor save/reload workflow', () => {
  test('create, save, reload, undo/redo, and export', async ({ page }) => {
    test.setTimeout(90_000)

    await page.goto('/create')
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()

    await page.locator('button.preset-card[data-preset="ig-post"]').click()
    await expect(page).toHaveURL(/\/edit\/[a-f0-9-]+/i, { timeout: 30_000 })
    // Fabric puts interaction on the upper canvas; lower is the paint surface.
    const canvas = page.locator('.canvas-stage .upper-canvas')
    await expect(canvas).toBeVisible({ timeout: 30_000 })

    const designUrl = page.url()

    // Add a rectangle
    await page
      .getByRole('toolbar', { name: 'Drawing tools' })
      .getByRole('button', { name: 'Rectangle' })
      .click()
    await canvas.click({ position: { x: 220, y: 240 } })
    await page.waitForTimeout(500)

    // Persist
    await page.getByRole('button', { name: 'Save', exact: true }).click()
    await expect(page.locator('.save-status')).toContainText(/Saved/i, { timeout: 15_000 })

    // Reload and confirm editor returns
    await page.reload()
    await expect(page).toHaveURL(designUrl)
    await expect(page.locator('.canvas-stage .upper-canvas')).toBeVisible({ timeout: 30_000 })
    await expect(page.locator('.save-status')).toBeVisible()

    // Modify: add text
    await page
      .getByRole('toolbar', { name: 'Drawing tools' })
      .getByRole('button', { name: 'Text' })
      .click()
    await page.locator('.canvas-stage .upper-canvas').click({ position: { x: 360, y: 320 } })
    await page.waitForTimeout(600)

    const undo = page.getByRole('toolbar', { name: 'Edit' }).getByRole('button', { name: 'Undo' })
    const redo = page.getByRole('toolbar', { name: 'Edit' }).getByRole('button', { name: 'Redo' })
    await expect(undo).toBeEnabled({ timeout: 10_000 })
    await undo.click()
    await page.waitForTimeout(400)
    await expect(redo).toBeEnabled({ timeout: 10_000 })
    await redo.click()
    await page.waitForTimeout(400)

    // Export current page PNG
    const downloadPromise = page.waitForEvent('download')
    await page.getByRole('button', { name: 'Export' }).click()
    await page.getByRole('menuitem', { name: /PNG · 1×/ }).click()
    const download = await downloadPromise
    expect(download.suggestedFilename().toLowerCase()).toMatch(/\.png$/)
  })
})
