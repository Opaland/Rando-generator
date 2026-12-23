import { expect, test } from '@playwright/test'
import { mockExternalNetwork } from './helpers.ts'

/**
 * #751 : le guide de démarrage n'était ni annoncé ni pris au clavier — focus
 * sur BODY, dix arrêts de tabulation avant « × » dont cinq sous le guide,
 * Échap sans effet (audit du 02/12, A5).
 */
const focusSur = (page: import('@playwright/test').Page) =>
  page.evaluate(() => {
    const a = document.activeElement
    return a === null || a === document.body ? 'BODY' : (a.getAttribute('data-testid') ?? a.tagName)
  })

for (const largeur of [390, 1280]) {
  test.describe(`à ${largeur} px`, () => {
    test.use({ viewport: { width: largeur, height: largeur === 390 ? 844 : 800 } })

    test('le guide est un dialogue nommé, qui prend le focus', async ({ page }) => {
      await mockExternalNetwork(page)
      await page.goto('/')
      const guide = page.getByRole('dialog', { name: 'Bienvenue sur Sentiers' })
      await expect(guide).toHaveCount(1)
      await expect.poll(() => focusSur(page)).toBe('guide-dialogue')
      // Ce n'est pas une commande : aucun liseré de focus autour d'elle. La
      // règle globale `[tabindex]:focus-visible`, chargée après, l'emportait.
      expect(
        await page.getByTestId('guide-dialogue').evaluate((n) => getComputedStyle(n).outlineStyle),
      ).toBe('none')
      // Premier arrêt : dans le guide, et non sous lui.
      await page.keyboard.press('Tab')
      expect(await focusSur(page)).toBe('onboarding-fermer')
    })

    test('au rechargement, un guide déjà fermé ne prend pas le focus au passage', async ({
      page,
    }) => {
      await mockExternalNetwork(page)
      await page.goto('/')
      await page.getByTestId('onboarding-fermer').click()
      await expect(page.getByTestId('onboarding-rouvrir')).toHaveCount(1)
      // Le guide est monté avant que la base réponde, puis retiré : s'il a
      // pris le focus entre-temps, la tabulation repart du milieu de la page.
      await page.addInitScript(() => {
        document.addEventListener('focusin', (e) => {
          const cible = e.target as HTMLElement
          if (cible.dataset['testid'] === 'guide-dialogue') document.title = 'guide-a-pris-le-focus'
        })
      })
      await page.reload()
      await expect(page.getByTestId('onboarding-rouvrir')).toHaveCount(1)
      await expect(page.getByTestId('onboarding')).toHaveCount(0)
      expect(await page.title()).not.toBe('guide-a-pris-le-focus')
      await page.keyboard.press('Tab')
      expect(['pourquoi-link', 'about-open']).toContain(await focusSur(page))
    })

    test('Échap ferme le guide et rend le focus à ce qui le rouvre', async ({ page }) => {
      await mockExternalNetwork(page)
      await page.goto('/')
      await expect.poll(() => focusSur(page)).toBe('guide-dialogue')
      await page.keyboard.press('Escape')
      await expect(page.getByTestId('onboarding')).toHaveCount(0)
      await expect.poll(() => focusSur(page)).toBe('onboarding-rouvrir')
      // Rouvert par le rappel : le focus va à « × », comme avant (#752).
      await page.keyboard.press('Enter')
      await expect.poll(() => focusSur(page)).toBe('onboarding-fermer')
      await page.keyboard.press('Escape')
      await expect.poll(() => focusSur(page)).toBe('onboarding-rouvrir')
    })
  })
}
