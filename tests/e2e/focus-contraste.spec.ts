import { test, expect } from '@playwright/test'
import { fermerLeGuide, mockExternalNetwork } from './helpers.ts'

/*
  #748 (audit d'accessibilité du 02/12, A1) : le liseré de focus tient 3:1
  contre son fond, le seuil de WCAG 1.4.11 pour un indicateur non textuel. Au
  rouge du balisage il tombait à 2,94:1 en thème sombre.

  Depuis #1096 c'est un double anneau, papier puis encre. Sur un panneau
  sombre en thème clair, l'encre se perd et c'est le papier qui se voit : on
  demande donc que **l'un des deux** tranche contre le fond réellement peint
  sous la commande, sur le bandeau sombre comme sur le papier.
*/
for (const theme of ['light', 'dark'] as const) {
  test.describe(`thème ${theme === 'dark' ? 'sombre' : 'clair'}`, () => {
    test.use({ colorScheme: theme, viewport: { width: 1280, height: 800 } })

    for (const { ou, testId } of [
      { ou: 'le bandeau', testId: 'about-open' },
      { ou: 'le panneau', testId: 'zone-pilat' },
    ]) {
      test(`le liseré de focus tient 3:1 sur ${ou}`, async ({ page }) => {
        await mockExternalNetwork(page)
        await page.goto('/')
        await fermerLeGuide(page)
        const bouton = page.getByTestId(testId)
        // Une touche d'abord : le focus posé ensuite est « au clavier ».
        await page.keyboard.press('Shift')
        await bouton.focus()
        await expect(bouton).toBeFocused()
        const mesurer = () =>
          bouton.evaluate((el) => {
            const rgb = (c: string) => (c.match(/[\d.]+/g) ?? []).map(Number)
            const lum = ([r = 0, g = 0, b = 0]: number[]) => {
              const f = (v: number) => {
                const s = v / 255
                return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
              }
              return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b)
            }
            const contraste = (a: string, b: string) => {
              const [x, y] = [lum(rgb(a)), lum(rgb(b))]
              return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)
            }
            let hote = el.parentElement
            while (hote && rgb(getComputedStyle(hote).backgroundColor)[3] === 0) hote = hote.parentElement
            const fond = getComputedStyle(hote ?? document.body).backgroundColor
            const st = getComputedStyle(el)
            const encre = st.outlineStyle === 'none' ? 0 : contraste(st.outlineColor, fond)
            const halo = /^rgb\([^)]*\) 0px 0px 0px 2px$/.exec(st.boxShadow)
            const papier = halo ? contraste(st.boxShadow, fond) : 0
            return { encre, papier, entreEux: halo ? contraste(st.outlineColor, st.boxShadow) : 0 }
          })
        await expect.poll(async () => {
          const m = await mesurer()
          return Math.max(m.encre, m.papier)
        }).toBeGreaterThanOrEqual(3)
        // Les deux anneaux se détachent l'un de l'autre : c'est ce qui les
        // rend visibles aussi sur la carte, dont le fond n'est pas connu.
        expect((await mesurer()).entreEux).toBeGreaterThanOrEqual(3)
      })
    }
  })
}
