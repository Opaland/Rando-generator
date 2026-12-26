import { test, expect } from '@playwright/test'
import { estAlEcran, mockExternalNetwork, ouvrirOnglet } from './helpers.ts'

/**
 * Une fiche dont le nom ne tient pas sur une ligne s'élargissait à la
 * largeur de son nom (26/12, parcours d'Inès).
 *
 * Mesuré à 390 px sur « Les Vallons de la Beffe et du Charbonnières », le
 * premier itinéraire entamé de la démonstration : contenu de 501 px dans une
 * fiche de 390, **croix de fermeture entre x = 441 et 485**, hors de l'écran,
 * et barre de progression à 80 % peinte pleine — son rail débordait avec le
 * reste.
 *
 * Le titre est coupé par une ellipse, et c'est ce qui trompait : `nowrap`
 * garde au texte sa largeur minimale entière, et la colonne implicite d'une
 * grille (`auto`) ne descend pas sous la largeur minimale de son contenu.
 * L'ellipse ne se déclenchait jamais — c'est la fiche qui cédait.
 *
 * Les boucles de `mockBoucles` s'appellent « Boucle 1 » : aucune fixture
 * n'avait un nom long, et les règles d'écran passaient au vert sur un état
 * que le défaut n'habite pas (§6quinquies).
 */
const NOM = 'Les Vallons de la Beffe et du Charbonnières par le chemin des Crêtes'

test.describe('téléphone (390 px, au doigt)', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })

  test('une fiche au nom long tient dans l’écran, et sa croix se touche', async ({ page }) => {
    await mockExternalNetwork(page)
    await page.route('**/data/boucles-metropole-lyon.json', (route) =>
      route.fulfill({
        json: {
          type: 'FeatureCollection',
          features: [1, 2, 3].map((gid) => ({
            type: 'Feature',
            properties: { gid, nom: `${NOM} ${String(gid)}`, commune_depart: 'Lyon' },
            geometry: {
              type: 'MultiLineString',
              coordinates: [
                Array.from({ length: 30 }, (_, i) => [4.8 + i * 0.001, 45.7 + gid * 0.02]),
              ],
            },
          })),
        },
      }),
    )
    await page.goto('/')
    await page.getByTestId('voir-un-exemple').click()
    await expect(page.getByTestId('demo-banner')).toBeVisible({ timeout: 10_000 })

    const fiche = page.getByTestId('itinerary-detail')
    // Convergence plutôt qu'ordre sûr (§6ter) : la liste arrive avec le calcul.
    await expect
      .poll(
        async () => {
          if (await fiche.isVisible().catch(() => false)) return true
          await ouvrirOnglet(page, 'progression')
          await page
            .getByTestId('itinerary-list')
            .getByRole('button', { name: new RegExp(NOM) })
            .first()
            .click({ timeout: 1_500 })
            .catch(() => undefined)
          await page
            .getByTestId('itinerary-card-detail-link')
            .click({ timeout: 1_500 })
            .catch(() => undefined)
          return false
        },
        { timeout: 30_000 },
      )
      .toBe(true)

    // Ce qui déborde, en pixels : zéro. Et la croix est **peinte** là où on
    // la touche (§1bis) — `toBeVisible` l'acceptait à 441 px d'un écran de 390.
    await expect
      .poll(() => fiche.evaluate((f) => f.scrollWidth - f.clientWidth), { timeout: 5_000 })
      .toBe(0)
    await expect.poll(() => estAlEcran(page, 'itinerary-detail-close')).toBe(true)
  })
})
