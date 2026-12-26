import { test, expect } from '@playwright/test'
import { mockBoucles, mockExternalNetwork, surChaqueOnglet, waitForMapReady } from './helpers.ts'

/**
 * Un `<button>` n'hérite pas de la couleur du texte : le navigateur lui
 * donne la sienne, `buttontext`, un noir pur en thème clair. Toute commande
 * dont la feuille de style oubliait de poser une couleur était donc écrite
 * en `#000` au lieu de l'encre — une septième couleur de texte, hors jeton,
 * sur « Quitter la démonstration » et sur chaque ligne de la liste des
 * itinéraires (audit design du 26/12, rejoué à la main).
 *
 * L'écart avec l'encre se voit peu en clair. Ce qui est gardé ici est le
 * rôle : aucune commande qui porte un texte ne doit tenir sa couleur du
 * navigateur. Le noir pur n'est la valeur d'aucun jeton de `src/index.css`,
 * donc le trouver peint, c'est trouver un oubli.
 */
const NOIR_DU_NAVIGATEUR = 'rgb(0, 0, 0)'

test.describe('téléphone (390 × 664, au doigt)', () => {
  test.use({ viewport: { width: 390, height: 664 }, hasTouch: true, isMobile: true })

  test('aucune commande à texte n’est écrite au noir du navigateur', async ({ page }) => {
    await mockExternalNetwork(page)
    await mockBoucles(page)
    await page.goto('/')
    await waitForMapReady(page)
    await page.getByTestId('voir-un-exemple').click()
    await expect(page.getByTestId('demo-banner')).toBeVisible({ timeout: 10_000 })

    const oublis: string[] = []
    let commandesLues = 0
    await surChaqueOnglet(page, async (cle) => {
      const lu = await page.evaluate((noir) => {
        const commandes = [...document.querySelectorAll<HTMLElement>('button, a[href], summary')]
          // Hors carte : les boutons de MapLibre sont des pictogrammes en
          // image de fond, sans texte, et leur feuille n'est pas la nôtre.
          .filter((e) => !e.closest('.maplibregl-map'))
          .filter((e) => e.innerText.trim() !== '')
          .filter((e) => e.getClientRects().length > 0)
        return {
          total: commandes.length,
          noires: commandes
            .filter((e) => getComputedStyle(e).color === noir)
            .map((e) => e.getAttribute('data-testid') ?? e.innerText.trim().slice(0, 30)),
        }
      }, NOIR_DU_NAVIGATEUR)
      commandesLues += lu.total
      oublis.push(...lu.noires.map((nom) => `${cle} : ${nom}`))
    })

    // Sans ce plancher, une page vide passerait le test (§1).
    expect(commandesLues).toBeGreaterThan(20)
    expect(oublis).toEqual([])
  })
})
