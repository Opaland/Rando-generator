import { test, expect, type Page } from '@playwright/test'
import { mockExternalNetwork, ouvrirOnglet, fermerLeGuide, afficherTousLesReseaux } from './helpers.ts'

/**
 * #768, décision du 29/12 : un sommaire en tête d'« À propos », et des liens
 * « ? » depuis les cases de réseau, Sauvegarde et Claude.
 *
 * « Visible » ne suffit pas (§1bis) : dans un dialogue haut de treize écrans,
 * tout a un rectangle. On demande donc ce qui est peint au milieu du titre,
 * et qu'il soit dans le haut du dialogue.
 */
async function titreAmene(page: Page, titre: string | RegExp) {
  const h3 = page.getByTestId('about-dialog').getByRole('heading', { level: 3, name: titre })
  await expect
    .poll(() =>
      h3.evaluate((el) => {
        const r = el.getBoundingClientRect()
        const dialogue = el.closest('dialog')?.getBoundingClientRect()
        const peint = document.elementFromPoint(r.left + 10, r.top + r.height / 2)
        return (
          peint !== null &&
          el.contains(peint) &&
          document.activeElement === el &&
          dialogue !== undefined &&
          r.top - dialogue.top < dialogue.height / 2
        )
      }),
    )
    .toBe(true)
}

for (const [nom, largeur] of [
  ['au téléphone', 390],
  ['au bureau', 1280],
] as const) {
  test.describe(nom, () => {
    test.use({ viewport: { width: largeur, height: 800 }, hasTouch: largeur < 800 })

    test.beforeEach(async ({ page }) => {
      await mockExternalNetwork(page)
      await page.goto('/')
      await fermerLeGuide(page)
    })

    test('le sommaire mène à une section, et la croix reste à portée', async ({ page }) => {
      await page.getByTestId('about-open').click()
      const dialogue = page.getByTestId('about-dialog')
      const sommaire = dialogue.getByRole('navigation', { name: 'Sommaire' })
      await expect(sommaire.getByRole('button')).toHaveCount(8)
      await sommaire.getByRole('button', { name: 'Prudence sur les sentiers' }).click()
      await titreAmene(page, 'Prudence sur les sentiers')

      // Loin du haut, sans remonter : l'en-tête est collant. Peinte **avant**
      // le clic, qui ferait défiler jusqu'à elle.
      await expect
        .poll(() =>
          dialogue.getByRole('button', { name: 'Fermer' }).evaluate((croix) => {
            const r = croix.getBoundingClientRect()
            return croix.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))
          }),
        )
        .toBe(true)
      await dialogue.getByRole('button', { name: 'Fermer' }).click()
      await expect(dialogue).toBeHidden()

      // Rouvert par son bouton, il repart du haut.
      await page.getByTestId('about-open').click()
      await expect.poll(() => dialogue.evaluate((d) => d.scrollTop)).toBe(0)
    })

    test('les « ? » mènent à la section qui répond', async ({ page }) => {
      await page.getByTestId('zone-pilat').click()
      await expect(page.getByTestId('zone-meta')).toContainText('3 itinéraires', {
        timeout: 15_000,
      })
      await afficherTousLesReseaux(page)
      const dialogue = page.getByTestId('about-dialog')

      await ouvrirOnglet(page, 'progression')
      await page.getByTestId('aide-reseaux').click()
      await titreAmene(page, /GR, GR de Pays, PR/)
      await expect(dialogue).toContainText('INTER')
      await page.keyboard.press('Escape')
      await expect(dialogue).toBeHidden()
      await expect(page.getByTestId('aide-reseaux')).toBeFocused()

      await ouvrirOnglet(page, 'reglages')
      for (const section of ['backup', 'reglage-claude']) {
        const bloc = page.getByTestId(section)
        await bloc.locator('summary').click()
        await bloc.getByTestId('aide-sortant').click()
        await titreAmene(page, 'Ce qui sort de votre appareil, et pour qui')
        await page.keyboard.press('Escape')
        await expect(dialogue).toBeHidden()
      }
    })
  })
}
