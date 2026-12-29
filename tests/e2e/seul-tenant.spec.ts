import { test, expect } from '@playwright/test'
import {
  afficherTousLesReseaux,
  estAlEcran,
  mockElevation,
  mockExternalNetwork,
  ouvrirLaFicheDuGr7,
} from './helpers.ts'

/** Une sortie sur le GR 7 de la fixture, de lon 4,50 jusqu'à `fin`. */
function gpxJusqua(fin: number): string {
  const lat = 45.4 + 15 / 111_195
  const points: string[] = []
  for (let lon = 4.5; lon <= fin + 0.0001; lon += 0.0002) {
    points.push(`<trkpt lat="${lat.toFixed(7)}" lon="${lon.toFixed(4)}"></trkpt>`)
  }
  return `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="e2e" xmlns="http://www.topografix.com/GPX/1/1">
  <trk><trkseg>${points.join('\n')}</trkseg></trk>
</gpx>`
}

/**
 * La continuité (#807) : le pourcentage ne dit pas si ce qui est fait l'est
 * d'un seul tenant. Les trois états de la fiche : rien, une partie, tout.
 */
for (const { cas, fin, phrase } of [
  { cas: 'sans sortie, rien n’est dit', fin: null, phrase: null },
  {
    cas: 'une moitié : le plus long morceau et le trou qui reste',
    fin: 4.515,
    phrase: 'Plus long morceau d’un seul tenant : 1,3 km ; il reste 1 trou.',
  },
  {
    cas: 'tout : d’un seul tenant, sans trou',
    fin: 4.53,
    phrase: 'Parcouru d’un seul tenant, sans aucun trou.',
  },
]) {
  test(cas, async ({ page }) => {
    await mockExternalNetwork(page)
    await mockElevation(page)
    await page.goto('/')
    await page.getByTestId('zone-pilat').click()
    await expect(page.getByTestId('zone-meta')).toContainText('3 itinéraires', {
      timeout: 15_000,
    })
    await afficherTousLesReseaux(page)
    if (fin !== null) {
      await page.getByTestId('gpx-input').setInputFiles({
        name: 'sortie.gpx',
        mimeType: 'application/gpx+xml',
        buffer: Buffer.from(gpxJusqua(fin), 'utf-8'),
      })
      await expect(page.getByTestId('global-pct')).toBeVisible()
    }
    await ouvrirLaFicheDuGr7(page, false)

    const ligne = page.getByTestId('detail-seul-tenant')
    if (phrase === null) {
      // La fiche est rendue : l'absence de la ligne veut dire quelque chose.
      await expect(page.getByTestId('itinerary-detail-milestone')).toBeVisible()
      await expect(ligne).toHaveCount(0)
      return
    }
    // `toHaveText` replie les espaces, insécables compris.
    await expect(ligne).toHaveText(phrase)
    await ligne.scrollIntoViewIfNeeded()
    await expect.poll(() => estAlEcran(page, 'detail-seul-tenant')).toBe(true)
  })
}
