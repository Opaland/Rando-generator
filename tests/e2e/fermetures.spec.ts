import { readFile } from 'node:fs/promises'
import { test, expect, type Page } from '@playwright/test'
import {
  activerLeGrosTexte,
  afficherTousLesReseaux,
  clickOnMap,
  estAlEcran,
  fermerLeGuide,
  hasMap,
  mockElevation,
  mockExternalNetwork,
  mockTilesOk,
  ouvrirOnglet,
  pilatFerme,
  waitForMapReady,
  type OverpassMock,
} from './helpers.ts'
import bouclesFixture from '../fixtures/boucles/metropole.json' with { type: 'json' }

/** Les fermetures qu'OpenStreetMap déclare : fiche, carte, propositions (#1102 à #1104). */
async function charger(page: Page, fixture?: unknown, zone = 'pilat'): Promise<OverpassMock> {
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
  return overpass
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

test('« Emporter ce qu’il reste » prévient à l’écran et dans le fichier (#1121)', async ({ page }) => {
  await charger(page, pilatFerme())
  for (const nom of [/Sentier des Crêtes/, /GR 7/]) {
    await page.getByTestId('itinerary-list').getByRole('button', { name: nom }).first().click()
    await page.getByTestId('itinerary-card-objectif').click()
  }
  await page.getByTestId('itinerary-card-close').click()
  const emporter = async (id: number) => {
    const telechargement = page.waitForEvent('download')
    await page.getByTestId(`objectif-reste-gpx-${String(id)}`).click()
    return readFile(await (await telechargement).path(), 'utf-8')
  }

  // 1002, le Sentier des Crêtes, porte le chemin 300, fermé.
  const avis = page.getByTestId('objectif-reste-ferme-1002')
  await avis.scrollIntoViewIfNeeded()
  await expect.poll(() => estAlEcran(page, 'objectif-reste-ferme-1002')).toBe(true)
  await expect(avis).toContainText('passe par 1 tronçon marqué fermé dans OpenStreetMap')
  await expect(page.getByTestId('objectif-reste-gpx-1002')).toHaveAccessibleDescription(/marqué fermé/)
  expect(await emporter(1002)).toMatch(/<desc>[^<]*1 tronçon marqué fermé dans OpenStreetMap/)

  // 1001, le GR 7, n'en porte pas.
  await expect(page.getByTestId('objectif-reste-ferme-1001')).toHaveCount(0)
  expect(await emporter(1001)).not.toContain('<desc>')
})

// En gros texte aussi : l'avis poussait « Enregistrer » hors du panneau.
for (const { largeur, gros, centre } of [
  { largeur: 1280, gros: false, centre: [4.525, 45.375] },
  { largeur: 1024, gros: true, centre: [4.55, 45.38] },
  { largeur: 390, gros: false, centre: [4.525, 45.375] },
]) {
  test(`le tracé prévient dès qu’il emprunte un tronçon fermé, à ${String(largeur)} px${gros ? ' en gros texte' : ''} (#1121)`, async ({ page }) => {
    await page.setViewportSize({ width: largeur, height: 844 })
    await charger(page, pilatFerme())
    test.skip(!(await hasMap(page)), 'WebGL indisponible dans ce navigateur headless')
    if (gros) await activerLeGrosTexte(page, false)
    if (largeur === 390) await ouvrirOnglet(page, 'sorties')
    await page.getByTestId('custom-draw').click()
    const avis = page.getByTestId('route-drawer-ferme')
    await expect(page.getByTestId('route-drawer')).toBeVisible()
    // Les trois points au-dessus du panneau, qui couvre le bas de la carte.
    await waitForMapReady(page)
    await page.evaluate((center) => {
      const carte = (
        window as unknown as {
          __sentiersMap: { jumpTo: (o: { center: number[]; zoom: number }) => void }
        }
      ).__sentiersMap
      carte.jumpTo({ center, zoom: 12 })
    }, centre)

    // Jusqu'au carrefour où commence le chemin fermé : on le touche, sans plus.
    await clickOnMap(page, 4.52, 45.4)
    await clickOnMap(page, 4.53, 45.4)
    await expect(page.getByTestId('route-drawer-stats')).toContainText('2 étapes')
    await expect(avis).toHaveCount(0)

    await clickOnMap(page, 4.53, 45.41)
    await expect(page.getByTestId('route-drawer-stats')).toContainText('3 étapes')
    await expect.poll(() => estAlEcran(page, 'route-drawer-ferme')).toBe(true)
    await expect(avis).toContainText('1 tronçon marqué fermé dans OpenStreetMap, sur ce tracé')
    // Prévenir n'empêche rien : le tracé reste enregistrable, sans défiler.
    await expect.poll(() => estAlEcran(page, 'route-drawer-save')).toBe(true)
    await expect(page.getByTestId('route-drawer-save')).toBeEnabled()

    await page.getByTestId('route-drawer-undo').click()
    await expect(avis).toHaveCount(0)
  })
}

test('un itinéraire tracé puis enregistré prévient encore, et avoue hors de sa zone (#1128)', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 844 })
  const overpass = await charger(page, pilatFerme())
  test.skip(!(await hasMap(page)), 'WebGL indisponible dans ce navigateur headless')
  await page.getByTestId('custom-draw').click()
  await waitForMapReady(page)
  await page.evaluate(() => {
    ;(
      window as unknown as {
        __sentiersMap: { jumpTo: (o: { center: number[]; zoom: number }) => void }
      }
    ).__sentiersMap.jumpTo({ center: [4.525, 45.375], zoom: 12 })
  })
  await clickOnMap(page, 4.52, 45.4)
  await clickOnMap(page, 4.53, 45.41)
  await expect(page.getByTestId('route-drawer-ferme')).toBeVisible()
  await page.getByTestId('route-drawer-save').click()

  const fiche = page.getByTestId('itinerary-detail')
  const ouvrir = async () => {
    await expect
      .poll(async () => {
        if (await fiche.isVisible()) return true
        const lien = page.getByTestId('itinerary-card-detail-link')
        if (await lien.isVisible()) await lien.click()
        else await page.getByTestId('custom-list').getByRole('button').first().click()
        return false
      })
      .toBe(true)
  }
  const exporter = async () => {
    const telechargement = page.waitForEvent('download')
    await page.getByTestId('itinerary-detail-export').click()
    return readFile(await (await telechargement).path(), 'utf-8')
  }
  await ouvrir()
  const avis = page.getByTestId('detail-fermeture')
  await avis.scrollIntoViewIfNeeded()
  await expect.poll(() => estAlEcran(page, 'detail-fermeture')).toBe(true)
  await expect(avis).toContainText('1 tronçon marqué fermé dans OpenStreetMap')
  await expect(page.getByTestId('detail-fermetures-manquantes')).toHaveCount(1)
  expect(await exporter()).toMatch(/<desc>[^<]*1 tronçon marqué fermé/)

  // Une autre zone, qui n'a pas ces chemins : on ne sait plus, et on le dit.
  await page.getByTestId('itinerary-detail-close').click()
  overpass.setFixture({
    elements: [
      {
        type: 'relation',
        id: 5001,
        tags: { type: 'route', route: 'hiking', network: 'lwn', name: 'Ailleurs' },
        members: [
          { type: 'way', ref: 5002, role: '', geometry: [{ lat: 45.7, lon: 4.1 }, { lat: 45.71, lon: 4.1 }] },
        ],
      },
    ],
  })
  await page.getByTestId('zone-loire').click()
  await expect(page.getByTestId('zone-meta')).toContainText('1 itinéraire', { timeout: 15_000 })
  await ouvrir()
  await expect(avis).toHaveCount(0)
  const inconnue = page.getByTestId('detail-fermeture-inconnue')
  await inconnue.scrollIntoViewIfNeeded()
  await expect.poll(() => estAlEcran(page, 'detail-fermeture-inconnue')).toBe(true)
  expect(await exporter()).toContain('Fermetures non vérifiées')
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
