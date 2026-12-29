import { test, expect } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'
import {
  afficherTousLesReseaux,
  buildGpx,
  fermerLeGuide,
  mockElevation,
  mockExternalNetwork,
  ouvrirLaFicheDuGr7,
} from './helpers.ts'

/**
 * La barre de progression est une échelle graphique (#1094) : un liseré et
 * trois graduations, à 25, 50 et 75 %.
 *
 * On lit les **pixels** au milieu de la hauteur, pas la feuille de style :
 * une graduation posée sous l'aplat, ou de la même couleur que lui, existe
 * dans le CSS et ne se voit pas (§1bis). Le seuil est celui de WCAG 1.4.11,
 * 3:1 pour un repère graphique.
 */

type Rgb = [number, number, number]

/** Les couleurs peintes au milieu de la barre, de gauche à droite. */
async function ligneDuMilieu(page: Page, barre: Locator): Promise<Rgb[]> {
  const image = (await barre.screenshot({ animations: 'disabled' })).toString('base64')
  return page.evaluate(async (b64) => {
    const i = new Image()
    i.src = `data:image/png;base64,${b64}`
    await i.decode()
    const c = document.createElement('canvas')
    c.width = i.width
    c.height = i.height
    const g = c.getContext('2d')
    if (!g) throw new Error('pas de contexte 2d')
    g.drawImage(i, 0, 0)
    const d = g.getImageData(0, Math.floor(i.height / 2), i.width, 1).data
    return Array.from(
      { length: i.width },
      (_, x): [number, number, number] => [d[x * 4] ?? 0, d[x * 4 + 1] ?? 0, d[x * 4 + 2] ?? 0],
    )
  }, image)
}

function contraste(a: Rgb, b: Rgb): number {
  const lum = (c: Rgb) => {
    const [r = 0, v = 0, bl = 0] = c.map((x) => {
      const s = x / 255
      return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
    })
    return 0.2126 * r + 0.7152 * v + 0.0722 * bl
  }
  const [x, y] = [lum(a), lum(b)]
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)
}

/** Le contraste le plus fort, à deux pixels près de `part`, contre le fond voisin. */
function repereA(ligne: Rgb[], part: number): number {
  const x = Math.round(ligne.length * part)
  const voisin = ligne[x - 8] as Rgb
  return Math.max(...ligne.slice(x - 2, x + 3).map((c) => contraste(c, voisin)))
}

for (const theme of ['light', 'dark'] as const) {
  test.describe(`thème ${theme === 'dark' ? 'sombre' : 'clair'}`, () => {
    test.use({ colorScheme: theme, viewport: { width: 1280, height: 800 } })

    test('la barre porte trois graduations lisibles, dans et hors de l’aplat', async ({ page }) => {
      await mockExternalNetwork(page)
      await mockElevation(page)
      await page.goto('/')
      await fermerLeGuide(page)
      await page.getByTestId('zone-pilat').click()
      await expect(page.getByTestId('zone-meta')).toContainText('3 itinéraires', { timeout: 15_000 })
      // Les trois cinquièmes du GR 7 : deux graduations recouvertes, une non.
      const entier = buildGpx(5)
      const points = entier.match(/<trkpt[^>]*><\/trkpt>/g) ?? []
      const partiel = entier.replace(points.join('\n'), points.slice(0, 92).join('\n'))
      await page.getByTestId('gpx-input').setInputFiles({
        name: 'partiel.gpx',
        mimeType: 'application/gpx+xml',
        buffer: Buffer.from(partiel),
      })
      await afficherTousLesReseaux(page)
      await ouvrirLaFicheDuGr7(page, false)
      const barre = page.getByTestId('itinerary-detail').getByRole('progressbar').first()
      await expect
        .poll(async () => Number(await barre.getAttribute('aria-valuenow')))
        .toBeGreaterThan(52)
      expect(Number(await barre.getAttribute('aria-valuenow'))).toBeLessThan(70)

      // Plusieurs largeurs, entières ou non : un trait d'un pixel peut
      // disparaître à l'une et se voir à la voisine.
      for (const largeur of [180, 183.5, 201, 214.25, 249, 262, 317.5]) {
        await barre.evaluate((el, l) => {
          el.style.width = `${String(l)}px`
        }, largeur)
        await expect
          .poll(
            async () => {
              const ligne = await ligneDuMilieu(page, barre)
              return Math.min(...[0.25, 0.5, 0.75].map((part) => repereA(ligne, part)))
            },
            { message: `la graduation la moins visible à ${String(largeur)} px, en contraste` },
          )
          .toBeGreaterThanOrEqual(3)
      }
      // Et seulement là : une hachure passerait la mesure précédente.
      const ligne = await ligneDuMilieu(page, barre)
      for (const part of [0.12, 0.37, 0.87]) {
        expect(repereA(ligne, part), `rien à ${String(part * 100)} %`).toBeLessThan(1.2)
      }
    })
  })
}
