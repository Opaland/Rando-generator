import { test, expect, type Locator, type Page } from '@playwright/test'
import {
  afficherTousLesReseaux,
  buildGpx,
  fermerLeGuide,
  mockElevation,
  mockExternalNetwork,
  mockTilesOk,
  ouvrirOnglet,
} from './helpers.ts'

/**
 * Le contraste élevé de Windows (#1108).
 *
 * Le navigateur y remplace les fonds par celui du thème : la légende perdait
 * ses couleurs, l'onglet actif et les barres leur remplissage. On lit les
 * pixels peints, pas le style calculé : c'est la capture qui tranche.
 */

/** Les couleurs peintes sur un élément, de la plus à la moins répandue. */
async function couleursPeintes(page: Page, cible: Locator): Promise<string[]> {
  const image = (await cible.screenshot()).toString('base64')
  return page.evaluate(async (donnees) => {
    const octets = Uint8Array.from(atob(donnees), (c) => c.charCodeAt(0))
    const bitmap = await createImageBitmap(new Blob([octets], { type: 'image/png' }))
    const toile = new OffscreenCanvas(bitmap.width, bitmap.height)
    const crayon = toile.getContext('2d')
    if (!crayon) throw new Error('pas de contexte 2D')
    crayon.drawImage(bitmap, 0, 0)
    const { data } = crayon.getImageData(0, 0, bitmap.width, bitmap.height)
    const comptes = new Map<string, number>()
    for (let i = 0; i < data.length; i += 4) {
      const couleur = `${String(data[i])},${String(data[i + 1])},${String(data[i + 2])}`
      comptes.set(couleur, (comptes.get(couleur) ?? 0) + 1)
    }
    return [...comptes].sort((a, b) => b[1] - a[1]).map(([couleur]) => couleur)
  }, image)
}

const enRvb = (hex: string) =>
  [1, 3, 5].map((i) => String(parseInt(hex.slice(i, i + 2), 16))).join(',')

for (const vue of [
  { nom: 'téléphone', width: 390, height: 844, compact: true },
  { nom: 'PC', width: 1280, height: 900, compact: false },
]) {
  test.describe(`contraste élevé — ${vue.nom}`, () => {
    test.use({
      viewport: { width: vue.width, height: vue.height },
      forcedColors: 'active',
      colorScheme: 'dark',
    })

    test('la légende, l’onglet actif et les barres se lisent encore', async ({ page }) => {
      await mockExternalNetwork(page)
      await mockTilesOk(page)
      await mockElevation(page)
      await page.goto('/')
      await fermerLeGuide(page)
      await page.getByTestId('zone-pilat').click()
      await expect(page.getByTestId('zone-meta')).toContainText('itinéraire')
      await afficherTousLesReseaux(page)
      if (vue.compact) await ouvrirOnglet(page, 'sorties')
      // Tout le GR 7 de la fixture : une barre pleine, et d'autres vides.
      await page.getByTestId('gpx-input').setInputFiles({
        name: 'sortie.gpx',
        mimeType: 'application/gpx+xml',
        buffer: Buffer.from(buildGpx(15), 'utf-8'),
      })

      const legende = page.getByTestId('map-legend')
      await expect(page.getByTestId('legende-etats')).toBeVisible()
      for (const [reseau, hex] of [
        ['GR', '#c8102e'],
        ['GRP', '#b34a08'],
        ['PR', '#d9a400'],
      ] as const) {
        const signe = legende.locator(`[data-reseau="${reseau}"] > span`)
        expect.soft(await couleursPeintes(page, signe), `pastille ${reseau}`).toContain(enRvb(hex))
      }
      const [fond] = await couleursPeintes(page, legende)
      for (const rang of [0, 1]) {
        const trait = page.getByTestId('legende-etats').locator('span > span').nth(rang)
        expect.soft((await couleursPeintes(page, trait))[0], `trait ${String(rang)}`).not.toBe(fond)
      }

      if (vue.compact) await ouvrirOnglet(page, 'progression')
      const actif = page.locator('[data-testid^="onglet-"][aria-current="page"]')
      await expect(actif).toHaveCount(1)
      const autre = page.getByTestId('onglet-reglages')
      const [fondActif] = await couleursPeintes(page, actif)
      const [fondAutre] = await couleursPeintes(page, autre)
      expect.soft(fondActif).not.toBe(fondAutre)

      const barres = page.getByTestId('itinerary-list').getByRole('progressbar')
      const pleine = barres.and(page.locator('[aria-valuenow="100"]')).first()
      const vide = barres.and(page.locator('[aria-valuenow="0"]')).first()
      await expect(pleine).toBeVisible()
      const [aplat] = await couleursPeintes(page, pleine)
      const [piste] = await couleursPeintes(page, vide)
      expect.soft(aplat, 'une barre pleine et une vide').not.toBe(piste)
    })
  })
}
