import { test, expect } from '@playwright/test'
import { mockBoucles, mockExternalNetwork, surChaqueOnglet, waitForMapReady } from './helpers.ts'

/**
 * L'écart **peint** entre deux blocs d'une section, contre l'écart déclaré
 * (#979).
 *
 * Une section est un `<details>` en grille. Les navigateurs récents placent
 * ce qui suit le `<summary>` dans une boîte interne, `::details-content` : la
 * grille n'a plus que deux enfants, et son `gap` ne s'applique qu'une fois.
 * Neuf sections sur dix se collaient, avec des feuilles toutes justes à la
 * lecture — d'où une mesure de ce qui est peint, et non du CSS.
 *
 * Vu rouge sans la règle de `src/index.css`.
 */
test('entre deux blocs d’une section, l’écart déclaré est l’écart peint', async ({ page }) => {
  await mockExternalNetwork(page)
  await mockBoucles(page)
  await page.goto('/')
  await waitForMapReady(page)
  await page.getByTestId('voir-un-exemple').click()
  await expect(page.getByTestId('demo-banner')).toBeVisible({ timeout: 10_000 })

  let lus = 0
  await surChaqueOnglet(page, async (cle) => {
    // Les calculs font encore naître des blocs : on boucle jusqu'à l'état
    // posé (§6ter). Un collage réel est permanent, il y survit.
    await expect
      .poll(async () => {
        const mesures = await page.evaluate(() =>
          [...document.querySelectorAll('details[open]')].flatMap((section) => {
            const style = getComputedStyle(section)
            const ecart = Number.parseFloat(style.rowGap)
            if (style.display !== 'grid' || !(ecart > 0)) return []
            const blocs = [...section.children].filter(
              (e) => e.getClientRects().length > 0 && getComputedStyle(e).position !== 'absolute',
            )
            return blocs.slice(1).map((bloc, i) => {
              const avant = blocs[i]
              return {
                quoi: `${section.querySelector('h2')?.textContent ?? '?'}, bloc ${String(i + 2)}`,
                manque:
                  ecart -
                  (bloc.getBoundingClientRect().top - avant.getBoundingClientRect().bottom),
              }
            })
          }),
        )
        lus += mesures.length
        // Un demi-pixel de tolérance : les hauteurs de texte sont fractionnaires.
        return mesures.filter((m) => m.manque > 0.5).map((m) => `${cle} : ${m.quoi}`)
      })
      .toEqual([])
  })

  // Plancher : une sonde qui ne lit rien ne garde rien.
  expect(lus).toBeGreaterThan(10)
})
