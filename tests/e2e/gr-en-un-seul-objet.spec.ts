import { test, expect, type Page } from '@playwright/test'
import {
  afficherTousLesReseaux,
  buildGpx,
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

const LAT = 45.4
/** La première étape est exactement la trace de `buildGpx` : 4,50 → 4,53. */
const DEBUT = 4.5
const PAS = 0.03

const etape = (id: number, depart: string, arrivee: string, i: number) => ({
  type: 'relation',
  id,
  // Le numéro est sur la mère seulement, comme pour le GR 34 : sans la
  // recherche élargie, « GR 900 » ne trouverait aucun de ces tronçons.
  tags: { type: 'route', route: 'hiking', network: 'nwn', from: depart, to: arrivee },
  members: [
    {
      type: 'way',
      ref: id * 10,
      role: '',
      geometry: Array.from({ length: 41 }, (_, k) => ({
        lat: LAT,
        lon: DEBUT + (i + k / 40) * PAS,
      })),
    },
  ],
})

const etapes = [
  // Rangées par OSM dans le désordre : c'est à l'écran de les remettre.
  etape(9502, 'Bessat', 'Colombier', 1),
  etape(9503, 'Colombier', 'Pélussin', 2),
  etape(9501, 'Rochetaillée', 'Bessat', 0),
]

const reponse = {
  elements: [
    ...etapes,
    {
      type: 'relation',
      id: 9500,
      tags: { type: 'superroute', route: 'hiking', network: 'nwn', ref: 'GR 900', name: 'Le Grand Tour' },
      members: etapes.map((e) => ({ type: 'relation', ref: e.id, role: '' })),
    },
    {
      type: 'relation',
      id: 9600,
      tags: { type: 'route', route: 'hiking', network: 'lwn', name: 'Boucle du lac' },
      members: [
        { type: 'way', ref: 96000, role: '', geometry: [{ lat: 45.3, lon: 4.4 }, { lat: 45.31, lon: 4.41 }] },
      ],
    },
  ],
}

test.beforeEach(async ({ page }) => {
  const overpass = await mockExternalNetwork(page)
  overpass.setFixture(reponse)
  await page.goto('/')
  await page.getByTestId('zone-pilat').click()
  await expect(page.getByTestId('zone-meta')).toContainText('4 itinéraires', { timeout: 15_000 })
  await afficherTousLesReseaux(page)
  await ouvrirOnglet(page, 'progression')
})

const groupe = (page: Page) => page.getByTestId('parcours-groupe')

test('un GR tient en une ligne, ses tronçons dessous dans l’ordre de la marche', async ({ page }) => {
  await expect(groupe(page)).toHaveCount(1)
  await expect(groupe(page).locator('summary')).toContainText('GR 900 — Le Grand Tour')
  await expect(groupe(page).locator('summary')).toContainText('3 tronçons chargés')
  const noms = groupe(page).getByRole('button')
  await expect(noms).toHaveCount(3)
  await expect(noms.nth(0)).toContainText('Rochetaillée – Bessat')
  await expect(noms.nth(1)).toContainText('Bessat – Colombier')
  await expect(noms.nth(2)).toContainText('Colombier – Pélussin')
  // Témoin : l'itinéraire qui n'est d'aucun parcours reste une ligne à part.
  await expect(groupe(page).getByText('Boucle du lac')).toHaveCount(0)
  await expect(
    page.getByTestId('itinerary-list').getByRole('button', { name: /Boucle du lac/ }),
  ).toBeVisible()
})

test('le total fait et restant suit les traces, pas les filtres', async ({ page }) => {
  const avancement = groupe(page).getByTestId('parcours-avancement')
  // Trois fois 0,03 degré de longitude à 45,4° : 7 km.
  await expect(avancement).toHaveText('0 km faits, reste 7 km')

  await ouvrirOnglet(page, 'sorties')
  await page.getByTestId('gpx-input').setInputFiles({
    name: 'premiere-etape.gpx',
    mimeType: 'application/gpx+xml',
    buffer: Buffer.from(buildGpx(0)),
  })
  await ouvrirOnglet(page, 'progression')
  // La première étape, et rien de plus que les quelques mètres de la
  // suivante que la tolérance atteint : le tiers du parcours.
  await expect(avancement).toHaveText(/^2,[345] km faits, reste 4,[567] km$/, { timeout: 15_000 })

  // Un tronçon sur trois passe le filtre ; le total du parcours, lui, tient.
  const apres = await avancement.innerText()
  await page.getByTestId('list-filter').fill('Pélussin')
  await expect(groupe(page).getByRole('button')).toHaveCount(1)
  await expect(groupe(page).locator('summary')).toContainText('1 sur 3 tronçons chargés')
  await expect(avancement).toHaveText(apres)
})

test('« GR 900 » retrouve des tronçons qui ne portent pas ce numéro', async ({ page }) => {
  await page.getByTestId('list-filter').fill('GR 900')
  await expect(groupe(page).getByRole('button')).toHaveCount(3)
  await expect(page.getByTestId('itinerary-list').getByRole('button')).toHaveCount(3)
})
