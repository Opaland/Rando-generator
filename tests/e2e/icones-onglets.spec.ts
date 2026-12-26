import { test, expect } from '@playwright/test'
import { ONGLETS, mockExternalNetwork, waitForMapReady } from './helpers.ts'

/**
 * Les icônes d'onglet étaient des émojis. Un émoji n'est pas dessiné par
 * l'application mais par la police d'émojis du système : la barre — la
 * seule chose toujours visible au téléphone — n'avait donc pas le même
 * visage sur Android, iOS et Windows, et ne suivait ni l'encre ni le thème
 * (audit design du 26/12).
 *
 * Ce qui est gardé : chaque onglet peint un dessin **à l'encre de son
 * libellé** (`currentColor`), et plus aucun pictogramme de police. « Le
 * dessin est-il joli » se décide ; ceci se mesure.
 */
test.describe('téléphone (390 × 664, au doigt)', () => {
  test.use({ viewport: { width: 390, height: 664 }, hasTouch: true, isMobile: true })

  test('chaque onglet peint une icône tracée, à l’encre de son libellé', async ({ page }) => {
    await mockExternalNetwork(page)
    await page.goto('/')
    await waitForMapReady(page)

    for (const cle of ONGLETS) {
      const lu = await page.getByTestId(`onglet-${cle}`).evaluate((bouton) => {
        const dessin = bouton.querySelector('svg')
        const trait = dessin?.querySelector('path, circle')
        const boite = dessin?.getBoundingClientRect()
        return {
          largeur: Math.round(boite?.width ?? 0),
          hauteur: Math.round(boite?.height ?? 0),
          // Le trait suit-il la couleur du texte de l'onglet ?
          aLEncre: trait ? getComputedStyle(trait).stroke === getComputedStyle(bouton).color : false,
          pictogrammes: [...(bouton as HTMLElement).innerText.matchAll(/\p{Extended_Pictographic}/gu)].length,
        }
      })
      expect(lu, cle).toEqual({
        largeur: lu.hauteur,
        hauteur: lu.hauteur,
        aLEncre: true,
        pictogrammes: 0,
      })
      // Un dessin de 0 px satisferait l'égalité ci-dessus (§1).
      expect(lu.hauteur, cle).toBeGreaterThanOrEqual(20)
    }
  })
})
