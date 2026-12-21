import { test, expect } from '@playwright/test'
import type { Page } from '@playwright/test'
import { buildGpx, mockExternalNetwork } from './helpers.ts'

/**
 * Issue #743 (audit du 02/12, U7) — importer une trace, ou l'ouvrir, ne la
 * montrait pas : centre et zoom identiques avant et après (z 9,6), et la
 * trace faisait quelques pixels. Un clic sur un itinéraire, lui, cadrait.
 *
 * La trace de `buildGpx` court de 4,5° à 4,53° E, à 45,4° N : un peu plus de
 * deux kilomètres. Ce qui est gardé : une fois la carte immobile, elle
 * contient toute la trace **et** s'y serre — moins de 0,2° de large, quand
 * la vue de la zone en fait bien plus.
 */
test.use({ viewport: { width: 1280, height: 900 } })

interface Vue {
  ouest: number
  sud: number
  est: number
  nord: number
}

function vue(page: Page): Promise<Vue | null> {
  return page.evaluate((): Vue | null => {
    const map = (
      window as unknown as {
        __sentiersMap?: {
          isMoving: () => boolean
          getBounds: () => {
            getWest: () => number
            getSouth: () => number
            getEast: () => number
            getNorth: () => number
          }
        }
      }
    ).__sentiersMap
    if (!map || map.isMoving()) return null
    const b = map.getBounds()
    return { ouest: b.getWest(), sud: b.getSouth(), est: b.getEast(), nord: b.getNorth() }
  })
}

async function attendreLaTraceCadree(page: Page): Promise<void> {
  await expect
    .poll(
      async () => {
        const v = await vue(page)
        if (!v) return 'en vol'
        const contient =
          v.ouest <= 4.5 && v.est >= 4.53 && v.sud <= 45.4 && v.nord >= 45.4
        const serre = v.est - v.ouest < 0.2
        return contient && serre ? 'cadrée' : JSON.stringify(v)
      },
      { timeout: 10_000, message: 'la carte ne cadre pas la trace' },
    )
    .toBe('cadrée')
}

async function avecLaZone(page: Page): Promise<void> {
  await mockExternalNetwork(page)
  await page.goto('/')
  await page.getByTestId('zone-pilat').click()
  await expect(page.getByTestId('zone-meta')).toContainText('3 itinéraires', {
    timeout: 15_000,
  })
}

test('importer une trace la cadre', async ({ page }) => {
  await avecLaZone(page)
  await page.getByTestId('gpx-input').setInputFiles({
    name: 'sortie.gpx',
    mimeType: 'application/gpx+xml',
    buffer: Buffer.from(buildGpx(0), 'utf-8'),
  })
  await attendreLaTraceCadree(page)
})

test('ouvrir une trace la cadre', async ({ page }) => {
  await avecLaZone(page)
  await page.getByTestId('gpx-input').setInputFiles({
    name: 'sortie.gpx',
    mimeType: 'application/gpx+xml',
    buffer: Buffer.from(buildGpx(0), 'utf-8'),
  })
  // On s'éloigne, puis on ouvre la trace : c'est l'ouverture qui doit cadrer.
  await page.evaluate(() => {
    const map = (
      window as unknown as { __sentiersMap?: { jumpTo: (o: unknown) => void } }
    ).__sentiersMap
    map?.jumpTo({ center: [5.5, 46], zoom: 7 })
  })
  await page.getByTestId('track-toggle-sortie.gpx').click()
  await attendreLaTraceCadree(page)
})
