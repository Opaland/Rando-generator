import { test, expect } from '@playwright/test'
import { mockBoucles, mockExternalNetwork, surChaqueOnglet, waitForMapReady } from './helpers.ts'

/**
 * Depuis #733, un texte d'action — lien ou bouton-lien — est à l'encre, comme
 * le texte qui l'entoure. Il ne se distingue donc plus par sa teinte : c'est
 * le **soulignement** qui dit « ceci se touche » (WCAG 1.4.1, pas la seule
 * couleur ; ici, plus de couleur du tout).
 *
 * Tant que les liens étaient rouges, un `text-decoration: none` posé sur l'un
 * d'eux ne coûtait rien. Aujourd'hui il le rendrait invisible, et rien ne
 * rougirait. Vu rouge en retirant le soulignement de `.btn-link`.
 *
 * Hors périmètre, et dit : la carte (MapLibre a sa feuille) et les liens
 * dessinés en bouton, qui ont un contour (`.btn-sur-sombre`, `.btn-secondary`,
 * `.btn-primary`).
 */
test.describe('téléphone (390 × 664, au doigt)', () => {
  test.use({ viewport: { width: 390, height: 664 }, hasTouch: true, isMobile: true })

  test('tout texte d’action est souligné', async ({ page }) => {
    await mockExternalNetwork(page)
    await mockBoucles(page)
    await page.goto('/')
    await waitForMapReady(page)
    await page.getByTestId('voir-un-exemple').click()
    await expect(page.getByTestId('demo-banner')).toBeVisible({ timeout: 10_000 })

    let lus = 0
    const nus: string[] = []
    await surChaqueOnglet(page, async (cle) => {
      const liens = await page.evaluate(() =>
        [...document.querySelectorAll<HTMLElement>('a[href], .btn-link')]
          .filter((e) => !e.closest('.maplibregl-map'))
          .filter((e) => !e.matches('.btn-primary, .btn-secondary, .btn-sur-sombre'))
          .filter((e) => e.getClientRects().length > 0)
          .map((e) => ({
            nom: e.getAttribute('data-testid') ?? e.innerText.trim().slice(0, 30),
            souligne: getComputedStyle(e).textDecorationLine.includes('underline'),
          })),
      )
      lus += liens.length
      for (const lien of liens) {
        if (!lien.souligne) nus.push(`${cle} : ${lien.nom}`)
      }
    })

    // Plancher : une sonde qui ne lit rien ne garde rien.
    expect(lus).toBeGreaterThan(3)
    expect(nus).toEqual([])
  })
})
