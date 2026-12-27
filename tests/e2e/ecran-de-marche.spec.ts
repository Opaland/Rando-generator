import { test, expect, type Page } from '@playwright/test'
import {
  emettrePosition,
  estAlEcran,
  fermerLeGuide,
  installerGeolocalisationPilotee,
  mockExternalNetwork,
  ouvrirOnglet,
} from './helpers.ts'

/*
  #978. L'écran qu'on lit en marchant : « Pause » était le bouton brut du
  navigateur, et l'explication d'un chiffre vide s'affichait à la taille du
  chiffre — sept lignes dans une colonne de 110 px.
*/
test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })

const style = (page: Page, testId: string) =>
  page.getByTestId(testId).evaluate((e) => {
    const s = getComputedStyle(e)
    return {
      police: parseFloat(s.fontSize),
      fond: s.backgroundColor,
      bord: s.borderTopStyle,
      rayon: s.borderTopLeftRadius,
      hauteur: e.getBoundingClientRect().height,
    }
  })

test('en marche : l’explication reste sous le chiffre, et Pause a un dessin', async ({ page }) => {
  await mockExternalNetwork(page)
  await installerGeolocalisationPilotee(page)
  await page.goto('/')
  await fermerLeGuide(page)
  await ouvrirOnglet(page, 'sorties')
  await page.getByTestId('sortie-demarrer').tap()
  await emettrePosition(page, { lon: 4.505, lat: 45.4, altitude: 200 })

  await expect(page.getByTestId('sortie-distance-pourquoi')).toBeVisible()
  const chiffre = await style(page, 'sortie-distance')
  const pourquoi = await style(page, 'sortie-distance-pourquoi')
  expect(pourquoi.police).toBeLessThan(chiffre.police)
  // Le retrait est typographique, jamais sous le plancher du dépôt (#500).
  expect(pourquoi.police).toBeGreaterThanOrEqual(14)

  // Deux lignes au plus à 390 px : la phrase n'est plus dans sa colonne.
  expect(pourquoi.hauteur).toBeLessThan(pourquoi.police * 1.6 * 2.5)
  // Tout tient au-dessus de la barre d'onglets, boutons compris.
  await expect.poll(() => estAlEcran(page, 'sortie-pause')).toBe(true)

  // `outset` est le bord en relief que pose le navigateur sans style.
  const pause = await style(page, 'sortie-pause')
  expect(pause.bord).not.toBe('outset')
  expect(pause.rayon).toBe((await style(page, 'sortie-terminer')).rayon)

  await page.getByTestId('sortie-pause').tap()
  expect((await style(page, 'sortie-reprendre')).bord).not.toBe('outset')
})
