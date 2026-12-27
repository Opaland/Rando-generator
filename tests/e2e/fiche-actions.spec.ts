import { test, expect } from '@playwright/test'
import {
  fermerLeGuide,
  afficherTousLesReseaux,
  mockElevation,
  mockExternalNetwork,
  ouvrirLaFicheDuGr7,
  ouvrirOnglet,
} from './helpers.ts'

/**
 * La fiche a **une** action en tête (issue #735).
 *
 * Cinq boutons au même dessin, dont le premier inclinait la carte. Le test ne
 * lit pas des noms de classe : il compte les boutons **pleins**, à leur fond
 * peint, et demande que le plein vienne avant les autres.
 */
for (const vue of [
  { nom: 'téléphone', width: 390, height: 844, compact: true },
  { nom: 'PC', width: 1280, height: 800, compact: false },
]) {
  test.describe(vue.nom, () => {
    test.use({ viewport: { width: vue.width, height: vue.height }, hasTouch: vue.compact })

    test('la fiche peint un seul bouton plein, et il vient en premier', async ({ page }) => {
      await mockExternalNetwork(page)
      await mockElevation(page)
      await page.goto('/')
      await fermerLeGuide(page)
      await ouvrirOnglet(page, 'carte')
      await page.getByTestId('zone-pilat').click()
      await page.getByTestId('zone-meta').waitFor({ state: 'attached' })
      await afficherTousLesReseaux(page)
      await ouvrirLaFicheDuGr7(page, vue.compact)

      const fiche = page.getByTestId('itinerary-detail')
      // Un bouton survolé change de fond : la souris s'écarte avant de lire.
      await page.mouse.move(0, 0)
      await expect(fiche.getByTestId('itinerary-detail-emporter')).toBeAttached()

      const lire = () =>
        fiche.evaluate((racine) => {
          // La valeur du jeton, résolue comme le navigateur la peint.
          const temoin = document.createElement('i')
          temoin.style.color = 'var(--action)'
          racine.append(temoin)
          const action = getComputedStyle(temoin).color
          temoin.remove()
          const boutons = [...racine.querySelectorAll<HTMLElement>('button[data-testid]')]
            .filter((b) => b.getClientRects().length > 0)
            .map((b) => ({
              id: b.dataset.testid ?? '',
              plein: getComputedStyle(b).backgroundColor === action,
              haut: b.getBoundingClientRect().top,
            }))
          return {
            pleins: boutons.filter((b) => b.plein).map((b) => b.id),
            ordre: boutons
              .filter((b) => /emporter|objectif|declare|export|imprimer|3d/.test(b.id))
              .sort((a, b) => a.haut - b.haut)
              .map((b) => b.id)
              .slice(0, 1),
          }
        })
      await expect
        .poll(lire)
        .toEqual({ pleins: ['itinerary-detail-emporter'], ordre: ['itinerary-detail-emporter'] })

      // Et le formulaire « je l'ai fait » n'en ajoute pas un second.
      await fiche.getByTestId('declare-ouvrir').click()
      await expect(fiche.getByTestId('declare-valider')).toBeVisible()
      await page.mouse.move(0, 0)
      await expect.poll(async () => (await lire()).pleins).toEqual(['itinerary-detail-emporter'])
    })
  })
}
