import { test, expect } from '@playwright/test'
import {
  afficherTousLesReseaux,
  estAlEcran,
  fermerLeGuide,
  grEnTroncons,
  mockExternalNetwork,
  ouvrirOnglet,
} from './helpers.ts'

/**
 * Un tronçon se nomme par ses villes (#912), et elles sont longues.
 *
 * Vu sur le vrai GR 70, à 390 px : le titre élargissait la carte résumé
 * au-delà de l'écran et emportait la croix avec lui, et la fiche coupait la
 * ville d'arrivée. Les autres fixtures n'ont que des noms courts.
 */
test.use({ viewport: { width: 390, height: 844 }, hasTouch: true })

const TITRE = 'GR 900 · Le Monastier-sur-Gazeille – Le Bouchet-Saint-Nicolas'

/** Rien d'écrêté, ni en largeur ni en hauteur. */
const entier = (element: Element) =>
  element.scrollHeight <= element.clientHeight + 1 &&
  element.scrollWidth <= element.clientWidth + 1

test('la carte résumé garde sa croix, et la fiche écrit les deux villes', async ({ page }) => {
  const overpass = await mockExternalNetwork(page)
  // Comme dans OSM : chaque étape du GR 70 porte la ref « GR 70 ».
  overpass.setFixture(
    JSON.parse(
      JSON.stringify(grEnTroncons())
        .replaceAll('Colombier', 'Le Monastier-sur-Gazeille')
        .replaceAll('Pélussin', 'Le Bouchet-Saint-Nicolas')
        .replaceAll('"from":', '"ref":"GR 900","from":'),
    ),
  )
  /*
    Une police large, imposée : le nombre de lignes dépend de celle du
    téléphone. Avec celle du conteneur, le titre tenait en trois lignes et le
    test passait ; avec celle de la CI, la ville d'arrivée était coupée.
  */
  await page.addInitScript(() => {
    document.addEventListener('DOMContentLoaded', () => {
      const style = document.createElement('style')
      style.textContent = 'h1, h2, h3 { font-family: monospace !important; }'
      document.head.append(style)
    })
  })
  await page.goto('/')
  await fermerLeGuide(page)
  await page.getByTestId('zone-pilat').click()
  await expect(page.getByTestId('zone-meta')).toContainText('6 itinéraires', { timeout: 15_000 })
  await afficherTousLesReseaux(page)
  await ouvrirOnglet(page, 'progression')
  await page
    .getByTestId('parcours-groupe')
    .filter({ hasText: 'GR 900' })
    .getByRole('button', { name: /Le Monastier-sur-Gazeille – Le Bouchet/ })
    .click()

  await expect.poll(() => estAlEcran(page, 'itinerary-card-close')).toBe(true)

  await page.getByTestId('itinerary-card-detail-link').click()
  const fiche = page.getByTestId('itinerary-detail').getByRole('heading', { name: TITRE })
  await expect(fiche).toBeVisible()
  await expect.poll(() => fiche.evaluate(entier)).toBe(true)
})
