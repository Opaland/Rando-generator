import { test, expect } from '@playwright/test'
import { mockBoucles, mockExternalNetwork, ouvrirOnglet, surChaqueOnglet, waitForMapReady } from './helpers.ts'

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

/**
 * Au survol, c'est la **forme** qui répond, pas la teinte (#980). Un lien
 * d'action prenait la brique de `.btn-danger` : « Choisissez vos fichiers »
 * ressemblait à « Supprimer » au moment de cliquer dessus.
 *
 * Vu rouge avec `color: var(--danger-texte)` au survol.
 */
test('au survol, un lien garde son encre et épaissit son soulignement', async ({ page }) => {
  await mockExternalNetwork(page)
  await page.goto('/')
  await waitForMapReady(page)
  await ouvrirOnglet(page, 'sorties')
  const lien = page.getByTestId('gpx-browse')
  const lire = () =>
    lien.evaluate((e) => {
      const style = getComputedStyle(e)
      return { couleur: style.color, trait: Number.parseFloat(style.textDecorationThickness) || 0 }
    })
  const repos = await lire()
  await lien.scrollIntoViewIfNeeded()
  await lien.hover()
  // La couleur a une transition : on attend l'état posé (§6ter).
  await expect.poll(async () => (await lire()).trait).toBeGreaterThan(repos.trait)
  await page.waitForTimeout(300)
  expect((await lire()).couleur).toBe(repos.couleur)
})
