import { test, expect } from '@playwright/test'
import { estAlEcran, fermerLeGuide, mockExternalNetwork } from './helpers.ts'

for (const [largeur, hauteur] of [
  [320, 640],
  [1280, 800],
] as const) {
  test(`le numéro de version ouvre trois nouveautés, à ${largeur} px`, async ({ page }) => {
    await page.setViewportSize({ width: largeur, height: hauteur })
    await mockExternalNetwork(page)
    await page.goto('/')
    await fermerLeGuide(page)

    await expect.poll(() => estAlEcran(page, 'version-open')).toBe(true)
    await page.getByTestId('version-open').click()
    const dialog = page.getByTestId('version-dialog')
    await expect(dialog.getByRole('listitem')).toHaveCount(3)
    await dialog.getByRole('button', { name: 'Fermer' }).click()
    await expect(dialog).toBeHidden()
  })
}
