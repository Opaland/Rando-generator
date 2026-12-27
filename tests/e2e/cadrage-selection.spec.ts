import { test, expect } from '@playwright/test'
import {
  afficherTousLesReseaux,
  fermerLeGuide,
  mockExternalNetwork,
  ouvrirOnglet,
  waitForMapReady,
} from './helpers.ts'

/**
 * Choisir un itinéraire au téléphone, feuille à mi-course : elle se replie, et
 * le cadrage la mesurait pendant ce mouvement — le tracé restait tassé en
 * haut, le bas de la carte vide (revue de passage du 27/12).
 */
test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })

test('le tracé choisi se cadre sur la carte que la feuille repliée laisse', async ({ page }) => {
  await mockExternalNetwork(page)
  await page.goto('/')
  await waitForMapReady(page)
  await fermerLeGuide(page)
  await ouvrirOnglet(page, 'carte')
  await page.getByTestId('zone-pilat').click()
  await expect(page.getByTestId('zone-meta')).toContainText('3 itinéraires', { timeout: 15_000 })
  await ouvrirOnglet(page, 'progression')
  await afficherTousLesReseaux(page)
  await page.getByTestId('itinerary-list').getByRole('button', { name: /GR 7/ }).first().click()

  // Le GR de la fixture : une ligne à 45,4° de latitude, de 4,50 à 4,53.
  const mesure = () =>
    page.evaluate(() => {
      const map = (
        window as unknown as {
          __sentiersMap?: {
            isMoving: () => boolean
            getContainer: () => HTMLElement
            project: (p: [number, number]) => { y: number }
          }
        }
      ).__sentiersMap
      const feuille = document.querySelector('[data-testid="sidebar"]')
      if (!map || !feuille || map.isMoving()) return 'en vol'
      if (feuille.getAnimations().length > 0) return 'feuille en mouvement'
      const carte = map.getContainer().getBoundingClientRect()
      const libre = feuille.getBoundingClientRect().top - carte.top
      return Math.round(map.project([4.515, 45.4]).y - libre / 2)
    })
  await expect
    .poll(
      async () => {
        const e = await mesure()
        return typeof e === 'number' && Math.abs(e) <= 8 ? 'au milieu' : e
      },
      { timeout: 15_000 },
    )
    .toBe('au milieu')
})
