import { expect, test, type Page } from '@playwright/test'
import pilat from '../fixtures/overpass/pilat.json' with { type: 'json' }
import { buildGpx, mockExternalNetwork, ouvrirOnglet, retenirLaReponse } from './helpers.ts'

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

test.describe('au téléphone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true })

  test('l’attente d’une zone et sa fin se disent hors de l’onglet « Carte » (#989)', async ({ page }) => {
    const relacher = await retenirLaReponse(page, '**/api/interpreter', (route) =>
      route.fulfill({ json: pilat }),
    )
    await page.getByTestId('zone-pilat').click()
    await ouvrirOnglet(page, 'progression')
    const region = page.getByTestId('zone-annonce')
    await expect(region).toHaveText('Chargement de la zone…')
    // Dans un conteneur `inert`, une région ne s'annonce pas.
    expect(await region.evaluate((e) => e.closest('[inert]') === null)).toBe(true)
    relacher()
    await expect(region).toContainText('Zone affichée : PNR du Pilat', { timeout: 15_000 })
  })
})

test('les titres ne sautent aucun niveau, sorties importées', async ({ page }) => {
  await chargerLePilat(page)
  await page.getByTestId('gpx-input').setInputFiles({
    name: 'sortie.gpx',
    mimeType: 'application/gpx+xml',
    buffer: Buffer.from(buildGpx(5)),
  })
  await expect(page.getByTestId('bilan-saison')).toHaveCount(1)
  // Le plan de la page, replis compris : c'est ce qu'on parcourt de titre en titre.
  const sauts = await page.locator('h1, h2, h3, h4, h5, h6').evaluateAll((titres) => {
    const niveau = (t: Element) => Number(t.tagName.slice(1))
    return titres
      .filter((t, i) => niveau(t) > (i === 0 ? 1 : niveau(titres[i - 1] as Element) + 1))
      .map((t) => `${t.tagName} ${t.textContent}`)
  })
  expect(sauts).toEqual([])
})
