import { test, expect } from '@playwright/test'
import { afficherTousLesReseaux, mockExternalNetwork } from './helpers.ts'
import { ouvrirOnglet } from './helpers.ts'

/**
 * Une sortie qui ne fait *que la première moitié* du GR 7 de la fixture
 * (lon 4,50 → 4,53). Avec la trace complète, il ne resterait rien à montrer.
 */
function gpxMoitie(): string {
  const lat = 45.4 + 15 / 111_195
  const points: string[] = []
  for (let lon = 4.5; lon <= 4.5151; lon += 0.0002) {
    points.push(`<trkpt lat="${lat.toFixed(7)}" lon="${lon.toFixed(4)}"></trkpt>`)
  }
  return `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="e2e" xmlns="http://www.topografix.com/GPX/1/1">
  <trk><trkseg>${points.join('\n')}</trkseg></trk>
</gpx>`
}

test.use({ hasTouch: true })

/** « Voir le départ » au téléphone : la feuille se replie, puis recadrait tout le GR. */
test('au téléphone, « Voir le départ » y mène vraiment (#802)', async ({ page }) => {
  await mockExternalNetwork(page)
  await page.goto('/')
  await page.getByTestId('zone-pilat').click()
  await expect(page.getByTestId('zone-meta')).toContainText('3 itinéraires', { timeout: 15_000 })
  await afficherTousLesReseaux(page)
  await page.getByTestId('gpx-input').setInputFiles({
    name: 'moitie.gpx',
    mimeType: 'application/gpx+xml',
    buffer: Buffer.from(gpxMoitie(), 'utf-8'),
  })
  await expect(page.getByTestId('global-pct')).toBeVisible()
  await page.getByTestId('itinerary-list').getByRole('button', { name: /GR 7 —/ }).click()
  await page.getByTestId('itinerary-card-objectif').click()
  await page.getByTestId('itinerary-card-close').click()

  await page.setViewportSize({ width: 390, height: 844 })
  await ouvrirOnglet(page, 'progression')
  await page.getByTestId('objectif-sortie-forme-1001').selectOption('traversee')
  await page.getByTestId('objectif-sortie-distance-1001').selectOption('5')
  await page.getByTestId('objectif-sortie-depart-1001').tap()

  // Le départ est à l'est de la moitié faite (4,515°), de près — et non au
  // milieu du GR entier, au zoom qui le montre en entier.
  await expect
    .poll(() =>
      page.evaluate(() => {
        const c = (window as unknown as {
          __sentiersMap: { getCenter: () => { lng: number }; getZoom: () => number; isMoving: () => boolean }
        }).__sentiersMap
        return !c.isMoving() && c.getZoom() >= 14.9 && c.getCenter().lng > 4.5155
      }),
    )
    .toBe(true)
  // Et il y reste, une fois la feuille posée.
  await page.waitForTimeout(1_000)
  expect(
    await page.evaluate(() =>
      (window as unknown as { __sentiersMap: { getZoom: () => number } }).__sentiersMap.getZoom(),
    ),
  ).toBeGreaterThanOrEqual(14.9)
})
