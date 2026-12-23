import { expect, test, type Page } from '@playwright/test'
import { mockExternalNetwork } from './helpers.ts'

/**
 * #753 : ni un filtre qui vide la liste ni la fin d'un chargement de zone
 * n'étaient annoncés (WCAG 4.1.3). Une région live n'est lue que si elle
 * existait **avant** que son texte change : on tient le nœud avant le geste,
 * et c'est lui qu'on relit. Ce qu'un lecteur d'écran en dit reste à vérifier
 * avec une personne.
 */
const chargerLePilat = async (page: Page) => {
  await page.getByTestId('zone-pilat').click()
  await expect(page.getByTestId('zone-meta')).toContainText('3 itinéraires', { timeout: 15_000 })
}

test.beforeEach(async ({ page }) => {
  await mockExternalNetwork(page)
  await page.goto('/')
  await page.getByTestId('onboarding-fermer').click()
})

test('la fin du chargement d’une zone est dite par une région déjà là', async ({ page }) => {
  const region = page.getByTestId('zone-annonce')
  await expect(region).toHaveAttribute('role', 'status')
  await expect(region).toHaveText('')
  const noeud = await region.elementHandle()
  await chargerLePilat(page)
  await expect.poll(() => noeud.evaluate((n) => n.textContent)).toMatch(/^Zone affichée : .*Pilat.*, 3 itinéraires$/)
})

test('un filtre qui change la liste le dit', async ({ page }) => {
  await chargerLePilat(page)
  const region = page.getByTestId('liste-annonce')
  await expect(region).toHaveAttribute('role', 'status')
  await expect(region).toHaveText('3 itinéraires affichés')
  const noeud = await region.elementHandle()
  const dit = () => noeud.evaluate((n) => n.textContent)
  await page.getByTestId('list-filter').fill('zzzz')
  await expect.poll(dit).toBe('Aucun itinéraire affiché')
  await page.getByTestId('list-filter').fill('')
  await expect.poll(dit).toBe('3 itinéraires affichés')
})

test('les régions masquées n’allongent pas la page (relecture adverse)', async ({ page }) => {
  // `.sr-only` est en absolu : sans ancêtre positionné, sa place au bas du
  // panneau allongeait le document, et la molette emportait toute l'application.
  await page.setViewportSize({ width: 1280, height: 800 })
  await chargerLePilat(page)
  await expect(page.getByTestId('liste-annonce')).toHaveCount(1)
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight))
    .toBeLessThanOrEqual(0)
})
