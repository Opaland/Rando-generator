import { test, expect } from '@playwright/test'
import { boutonsPeints, EXCEPTIONS_DE_BOUTONS, FAMILLES_DE_BOUTONS } from './familles-de-boutons.ts'
import { mockBoucles, mockExternalNetwork, surChaqueOnglet, waitForMapReady } from './helpers.ts'

/**
 * Les boutons **sous le pli**, au téléphone.
 *
 * Les règles d'écran tiennent chaque bouton peint dans le cadre à une
 * famille connue (`familles-de-boutons.ts`, la seule liste). Mais à 390 px,
 * la plupart des boutons d'un onglet ne sont pas dans le cadre : ils
 * attendent qu'on fasse défiler. Ce test lit ceux-là, dans les quatre
 * onglets de la démonstration, contre **la même liste**.
 *
 * Vu rouge en donnant à `.btn-secondary` un rayon de 9 px.
 */
test.describe('téléphone (390 × 664, au doigt)', () => {
  test.use({ viewport: { width: 390, height: 664 }, hasTouch: true, isMobile: true })

  test('sous le pli aussi, chaque bouton appartient à une famille connue', async ({ page }) => {
    await mockExternalNetwork(page)
    await mockBoucles(page)
    await page.goto('/')
    await waitForMapReady(page)
    await page.getByTestId('voir-un-exemple').click()
    await expect(page.getByTestId('demo-banner')).toBeVisible({ timeout: 10_000 })

    let lus = 0
    await surChaqueOnglet(page, async (cle) => {
      lus += (await boutonsPeints(page, true)).length
      // Convergence, pas une photo (§6ter) : un bouton qu'on vient de toucher
      // est en transition de couleur.
      await expect
        .poll(
          async () =>
            (await boutonsPeints(page, true))
              .filter((b) => !(b.cle in FAMILLES_DE_BOUTONS) && !(b.quoi in EXCEPTIONS_DE_BOUTONS))
              .map((b) => `${cle} : ${b.quoi} → ${b.cle}`),
          { timeout: 5_000 },
        )
        .toEqual([])
    })

    // Plancher : une sonde qui ne lit rien ne garde rien.
    expect(lus).toBeGreaterThan(20)
  })
})
