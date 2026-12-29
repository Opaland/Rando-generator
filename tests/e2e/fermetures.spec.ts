import { test, expect, type Page } from '@playwright/test'
import {
  afficherTousLesReseaux,
  estAlEcran,
  fermerLeGuide,
  hasMap,
  mockElevation,
  mockExternalNetwork,
  mockTilesOk,
  pilatFerme,
  waitForMapReady,
} from './helpers.ts'
import bouclesFixture from '../fixtures/boucles/metropole.json' with { type: 'json' }

/** Les fermetures qu'OpenStreetMap déclare : fiche, carte, propositions (#1102 à #1104). */
async function charger(page: Page, fixture?: unknown, zone = 'pilat'): Promise<void> {
  const overpass = await mockExternalNetwork(page)
  await mockTilesOk(page)
  await mockElevation(page)
  if (fixture) overpass.setFixture(fixture)
  if (zone === 'rhone') {
    await page.route('**/data/boucles-metropole-lyon.json', (route) =>
      route.fulfill({ json: bouclesFixture }),
    )
  }
  await page.goto('/')
  await fermerLeGuide(page)
  await page.getByTestId(`zone-${zone}`).click()
  await expect(page.getByTestId('zone-meta')).toContainText('itinéraires', { timeout: 15_000 })
  await afficherTousLesReseaux(page)
}

async function ouvrirLaFiche(page: Page, nom: RegExp): Promise<void> {
  await page.getByTestId('itinerary-list').getByRole('button', { name: nom }).first().click()
  await page.getByTestId('itinerary-card-detail-link').click()
  await expect(page.getByTestId('itinerary-detail')).toBeVisible()
}

/** Les chemins que la couche des barres peint vraiment. */
async function cheminsBarres(page: Page): Promise<number[]> {
  return page.evaluate(() => {
    const carte = (
      window as unknown as {
        __sentiersMap: {
          queryRenderedFeatures: (o: { layers: string[] }) => { properties: { wayId: number } }[]
        }
      }
    ).__sentiersMap
    return [
      ...new Set(
        carte.queryRenderedFeatures({ layers: ['trails-fermes'] }).map((f) => f.properties.wayId),
      ),
    ]
  })
}

test('un tronçon fermé se dit sur la fiche, la carte et la proposition de sortie', async ({ page }) => {
  await charger(page, pilatFerme())

  // « Prochaine sortie » : la ligne concernée, et elle seule, à la même place.
  const lignes = page.getByTestId('next-outing').getByRole('listitem')
  await expect(lignes.first()).toContainText('Sentier des Crêtes')
  await expect(lignes.first().getByTestId('next-outing-ferme')).toBeVisible()
  await expect(page.getByTestId('next-outing-ferme')).toHaveCount(1)

  await expect(page.getByTestId('legende-fermetures')).toBeVisible()
  if (await hasMap(page)) {
    await waitForMapReady(page)
    await expect.poll(() => cheminsBarres(page)).toEqual([300])
  }

  await ouvrirLaFiche(page, /Sentier des Crêtes/)
  const avis = page.getByTestId('detail-fermeture')
  await avis.scrollIntoViewIfNeeded()
  await expect.poll(() => estAlEcran(page, 'detail-fermeture')).toBe(true)
  await expect(avis).toContainText('1 tronçon marqué fermé dans OpenStreetMap, soit 1,1 km')
  await expect(avis).toContainText('Accès interdit sur 1,1 km, chemin modifié le 12/11/2025')
  await expect(avis).not.toContainText('fermé depuis')
  await expect(avis.getByRole('link')).toHaveAttribute('href', 'https://www.openstreetmap.org/way/300')

  // Sur la feuille imprimée, l'avis reste ; ce qui se touche, non (#552).
  await expect(page.getByTestId('aide-prudence')).toBeVisible()
  await page.emulateMedia({ media: 'print' })
  await expect(avis).toBeVisible()
  await expect(avis.getByTestId('fermeture-lien')).toBeHidden()
  await expect(page.getByTestId('aide-prudence')).toBeHidden()
  await page.emulateMedia({ media: 'screen' })

  // Le voisin partage un chemin avec lui, pas le chemin fermé.
  await page.getByTestId('itinerary-detail-close').click()
  await ouvrirLaFiche(page, /GR 7/)
  await expect(page.getByTestId('detail-fermeture')).toHaveCount(0)
})

test('un objectif dit ce qui, dans le reste à marcher, est marqué fermé', async ({ page }) => {
  await charger(page, pilatFerme())
  const epingler = async (nom: RegExp) => {
    await page.getByTestId('itinerary-list').getByRole('button', { name: nom }).first().click()
    await page.getByTestId('itinerary-card-objectif').click()
  }
  await epingler(/Sentier des Crêtes/)
  await epingler(/GR 7/)
  const objectifs = page.getByTestId('objectifs-list')
  const phrase = 'passe par un tronçon marqué fermé dans OpenStreetMap'
  await expect(objectifs.getByRole('button').filter({ hasText: phrase })).toHaveCount(1)
  await expect(objectifs.getByRole('button').filter({ hasText: 'd’un trait' }).filter({ hasNotText: phrase })).not.toHaveCount(0)
})

test('sans tronçon fermé, rien ne dit que la voie est libre', async ({ page }) => {
  await charger(page)
  await expect(page.getByTestId('next-outing')).toBeVisible()
  await expect(page.getByTestId('next-outing-ferme')).toHaveCount(0)
  await expect(page.getByTestId('map-legend')).toBeVisible()
  await expect(page.getByTestId('legende-fermetures')).toHaveCount(0)

  await ouvrirLaFiche(page, /Sentier des Crêtes/)
  await expect(page.getByTestId('detail-fermeture')).toHaveCount(0)
  const manque = page.getByTestId('detail-fermetures-manquantes')
  await manque.scrollIntoViewIfNeeded()
  await expect.poll(() => estAlEcran(page, 'detail-fermetures-manquantes')).toBe(true)
  await expect(manque).toContainText('ne veut pas dire que le passage est libre')
  // Pas la fiche entière : un refuge peut y être « annoncé ouvert ».
  await expect(page.getByTestId('detail-quality')).not.toContainText(/\bouverte?s?\b/i)

  await manque.getByRole('button').click()
  await expect(page.getByTestId('about-dialog')).toContainText('marqué fermé dans OpenStreetMap')
})

test('une boucle locale ne parle pas de fermeture', async ({ page }) => {
  await charger(page, undefined, 'rhone')
  await ouvrirLaFiche(page, /Les Vallons de la Beffe/)
  await expect(page.getByTestId('detail-local-info')).toBeVisible()
  await expect(page.getByTestId('detail-fermeture')).toHaveCount(0)
  await expect(page.getByTestId('detail-fermetures-manquantes')).toHaveCount(0)
})
