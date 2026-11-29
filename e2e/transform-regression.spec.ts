import { expect, test, type Page } from '@playwright/test'
import { readFileSync, readdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

/**
 * Task 1 visual baselines — one screenshot per transform fixture JSON.
 * Unit tests cover JSON + Fabric round-trips; this suite captures rendered output.
 *
 * Update snapshots: `npx playwright test e2e/transform-regression.spec.ts --update-snapshots`
 */
const here = dirname(fileURLToPath(import.meta.url))
const fixturesDir = join(here, '../src/test/fixtures/transformRegression')

const fixtureFiles = readdirSync(fixturesDir)
  .filter((name) => name.endsWith('.json'))
  .sort()

async function seedDesign(page: Page, document: Record<string, unknown>) {
  // Hub calls listDesigns() which opens IndexedDB with the real schema.
  await page.goto('/create')
  await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible({
    timeout: 30_000,
  })

  await page.evaluate(async (doc) => {
    await new Promise<void>((resolve, reject) => {
      const request = indexedDB.open('reverse-engineered', 2)
      request.onerror = () => reject(request.error ?? new Error('IndexedDB open failed'))
      request.onsuccess = () => {
        const database = request.result
        if (
          !database.objectStoreNames.contains('designs') ||
          !database.objectStoreNames.contains('assets')
        ) {
          reject(new Error('IndexedDB schema missing designs/assets stores'))
          database.close()
          return
        }
        const transaction = database.transaction('designs', 'readwrite')
        transaction.oncomplete = () => {
          database.close()
          resolve()
        }
        transaction.onerror = () =>
          reject(transaction.error ?? new Error('IndexedDB write failed'))
        transaction.objectStore('designs').put(doc)
      }
    })
  }, document)
}

test.describe.configure({ mode: 'serial' })

test.describe('transform regression screenshots', () => {
  test.beforeAll(async ({ browser }) => {
    const page = await browser.newPage()
    await page.goto('/create')
    await page.evaluate(async () => {
      await new Promise<void>((resolve, reject) => {
        const request = indexedDB.deleteDatabase('reverse-engineered')
        request.onsuccess = () => resolve()
        request.onerror = () => reject(request.error ?? new Error('IndexedDB delete failed'))
        request.onblocked = () => resolve()
      })
    })
    await page.close()
  })

  for (const file of fixtureFiles) {
    const id = file.replace(/\.json$/, '')

    test(`${id} matches baseline screenshot`, async ({ page }) => {
      const document = JSON.parse(readFileSync(join(fixturesDir, file), 'utf8')) as {
        id: string
      }

      await seedDesign(page, document)
      await page.goto(`/edit/${document.id}`)
      await expect(page.locator('.canvas-stage .lower-canvas')).toBeVisible({
        timeout: 30_000,
      })
      // Allow Fabric hydrate + optional image materialization to settle.
      await page.waitForTimeout(1200)
      // Deselect so Fabric control handles are not baked into upper-canvas.
      await page.keyboard.press('Escape')
      await page.locator('.canvas-overlays').evaluate((el) => {
        ;(el as HTMLElement).style.display = 'none'
      })
      await page.waitForTimeout(200)

      // lower-canvas = design pixels only (no selection chrome / overlays).
      await expect(page.locator('.canvas-stage .lower-canvas')).toHaveScreenshot(
        `${id}.png`,
        {
          animations: 'disabled',
          maxDiffPixelRatio: 0.02,
        },
      )
    })
  }
})
