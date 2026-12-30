import AxeBuilder from '@axe-core/playwright'
import { test, expect, type Page } from '@playwright/test'
import {
  afficherTousLesReseaux,
  buildGpx,
  grEnTroncons,
  mockExternalNetwork,
  ouvrirOnglet,
} from './helpers.ts'

/**
 * « Où en suis-je du GR 70 ? » (#912) : la liste répond sur une ligne.
 *
 * Le rangement est gardé par `tests/unit/parcoursEnTroncons.test.ts`, sur la
 * vraie réponse d'OSM. Ici, ce qui ne se voit qu'à l'écran : le total bouge
 * quand on importe une trace, il ne dépend pas des filtres, et la recherche
 * retrouve un tronçon par le numéro de son parcours.
 */

test.beforeEach(async ({ page }) => {
  const overpass = await mockExternalNetwork(page)
  overpass.setFixture(grEnTroncons())
  await page.goto('/')
  await page.getByTestId('zone-pilat').click()
  // Six, pas sept : l'étape partagée ne compte qu'une fois.
  await expect(page.getByTestId('zone-meta')).toContainText('6 itinéraires', { timeout: 15_000 })
  await afficherTousLesReseaux(page)
  await ouvrirOnglet(page, 'progression')
})

const groupe = (page: Page, nom = 'GR 900') =>
  page.getByTestId('parcours-groupe').filter({ hasText: nom })

test('un GR tient en une ligne, ses tronçons dessous dans l’ordre de la marche', async ({ page }) => {
  await expect(page.getByTestId('parcours-groupe')).toHaveCount(2)
  const resume = groupe(page).locator('summary')
  await expect(resume).toContainText('GR 900 — Le Grand Tour')
  await expect(resume).toContainText('4 tronçons chargés, variantes comprises')
  const noms = groupe(page).getByRole('button')
  await expect(noms).toHaveCount(4)
  await expect(noms.nth(0)).toContainText('Rochetaillée – Bessat')
  await expect(noms.nth(1)).toContainText('Bessat – Colombier')
  await expect(noms.nth(2)).toContainText('Colombier – Pélussin')
  // Mêmes villes que la deuxième : c'est son nom qui la distingue.
  await expect(noms.nth(3)).toContainText('variante haute')
  // Le second parcours garde l'étape partagée, sinon son total est faux.
  await expect(groupe(page, 'GR 901').getByRole('button')).toHaveCount(2)
  await expect(groupe(page, 'GR 901').locator('summary')).not.toContainText('variantes')
  // Témoin : l'itinéraire qui n'est d'aucun parcours reste une ligne à part.
  await expect(
    page.getByTestId('itinerary-list').getByRole('button', { name: /Boucle du lac/ }),
  ).toBeVisible()
  await expect(
    page.getByTestId('parcours-groupe').getByRole('button', { name: /Boucle du lac/ }),
  ).toHaveCount(0)
})

test('le total fait et restant suit les traces, pas les filtres', async ({ page }) => {
  const avancement = groupe(page).getByTestId('parcours-avancement')
  // Quatre fois 0,03 degré de longitude à 45,4° : 9,4 km.
  await expect(avancement).toHaveText('0 km faits, reste 9,4 km')

  await ouvrirOnglet(page, 'sorties')
  await page.getByTestId('gpx-input').setInputFiles({
    name: 'premiere-etape.gpx',
    mimeType: 'application/gpx+xml',
    buffer: Buffer.from(buildGpx(0)),
  })
  await ouvrirOnglet(page, 'progression')
  // La première étape : le quart du parcours.
  await expect(avancement).toHaveText(/^2,[345] km faits, reste (7|6,9|7,1) km$/, {
    timeout: 15_000,
  })

  // `textContent` et non `innerText` : une ligne hors de l'écran n'est pas
  // rendue (#1127), et `innerText` y rend une chaîne vide.
  const apres = (await avancement.textContent()) ?? ''
  expect(apres).not.toBe('')
  await page.getByTestId('list-filter').fill('Pélussin')
  await expect(groupe(page).getByRole('button')).toHaveCount(1)
  await expect(groupe(page).locator('summary')).toContainText('1 sur 4 tronçons chargés')
  await expect(avancement).toHaveText(apres)
})

test('une étape cochée sans trace se lit sur la ligne et sur le parcours', async ({ page }) => {
  const etape = groupe(page).getByRole('button', { name: /Colombier – Pélussin/ })
  await etape.click()
  await page.getByTestId('itinerary-card-detail-link').click()
  await page.getByTestId('declare-ouvrir').click()
  await page.getByTestId('declare-valider').click()
  await expect(page.getByTestId('declare-etat')).toBeVisible()
  await page.keyboard.press('Escape')
  await ouvrirOnglet(page, 'progression')

  await expect(groupe(page).getByTestId('ligne-declaree')).toHaveCount(1)
  await expect(etape.getByTestId('ligne-declaree')).toBeVisible()
  // À côté du mesuré, jamais dedans ; et ce n'est plus à faire.
  await expect(groupe(page).getByTestId('parcours-avancement')).toHaveText(
    '0 km faits, 2,3 km déclarés, reste 7 km',
  )
  await expect(groupe(page).locator('summary')).toContainText('0 %')
})

test('« GR 900 » retrouve des tronçons qui ne portent pas ce numéro', async ({ page }) => {
  await page.getByTestId('list-filter').fill('GR 900')
  await expect(groupe(page).getByRole('button')).toHaveCount(4)
  await expect(page.getByTestId('itinerary-list').getByRole('button', { name: /Boucle du lac/ })).toHaveCount(0)
})

test('fermée par Échap, la fiche rend le focus au parcours d’où l’on vient', async ({ page }) => {
  // L'étape partagée a deux lignes ; on part de la seconde.
  const depart = groupe(page, 'GR 901').getByRole('button', { name: /Rochetaillée – Bessat/ })
  await depart.focus()
  await page.keyboard.press('Enter')
  const lien = page.getByTestId('itinerary-card-detail-link')
  await lien.focus()
  await page.keyboard.press('Enter')
  await expect(page.getByTestId('itinerary-detail')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByTestId('itinerary-detail')).toHaveCount(0)
  await expect(depart).toBeFocused()
})

test('le parcours groupé n’a pas de violation a11y sérieuse', async ({ page }) => {
  await expect(groupe(page)).toBeVisible()
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa'])
    .include('[data-testid="itinerary-list"]')
    .analyze()
  expect(
    violations
      .filter((v) => ['serious', 'critical'].includes(v.impact ?? ''))
      .map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`),
  ).toEqual([])
})
