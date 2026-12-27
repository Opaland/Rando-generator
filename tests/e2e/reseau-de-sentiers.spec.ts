import { test, expect } from '@playwright/test'
import { afficherTousLesReseaux, mockExternalNetwork, ouvrirOnglet } from './helpers.ts'

/**
 * Un réseau de sentiers arrive à l'écran comme un seul objet (#911, #912).
 *
 * Le rangement lui-même est gardé par `tests/unit/relationsMeres.test.ts`.
 * Ce fichier éprouve ce qui ne se voit qu'à l'écran : la liste ne montre plus
 * les tronçons un par un, et la fiche d'un réseau ne propose ni durée, ni
 * étapes, ni profil — elle ne demande donc rien à l'altimétrie.
 *
 * La forme de la fixture est celle mesurée en Isère le 26/12 : des relations
 * sans nom ni numéro, membres d'une relation `type=network` nommée.
 */

const chemin = (id: number, lon: number, lat: number, pas = 0.004) => ({
  type: 'way',
  ref: id,
  role: '',
  geometry: [
    { lat, lon },
    { lat: lat + pas, lon: lon + pas },
  ],
})

function reseauDuVercors(): unknown {
  const troncons = [0, 1, 2, 3].map((i) => ({
    type: 'relation',
    id: 9100 + i,
    tags: { type: 'route', route: 'hiking', network: 'lwn', 'network:type': 'node_network' },
    // Disjoints exprès : un réseau n'est pas un tracé d'un seul tenant. Et
    // longs — une douzaine de kilomètres chacun, près de cinquante en tout :
    // en dessous d'une journée de marche la fiche ne découpe aucune étape,
    // et « pas d'étapes » ne pouvait pas échouer (relecture du 27/12).
    members: [chemin(91000 + i, 4.3 + i * 0.03, 45.3 + i * 0.02, 0.09)],
  }))
  return {
    elements: [
      ...troncons,
      {
        type: 'relation',
        id: 9200,
        tags: { type: 'route', route: 'hiking', network: 'lwn', name: 'Boucle du lac' },
        members: [chemin(92000, 4.6, 45.38)],
      },
      {
        type: 'relation',
        id: 9000,
        tags: { type: 'network', network: 'lwn', name: 'Réseau pédestre du Vercors' },
        members: troncons.map((t) => ({ type: 'relation', ref: t.id, role: '' })),
      },
    ],
  }
}

test.beforeEach(async ({ page }) => {
  const overpass = await mockExternalNetwork(page)
  overpass.setFixture(reseauDuVercors())
  await page.goto('/')
  await page.getByTestId('zone-pilat').click()
  // Deux itinéraires, et non cinq : les quatre tronçons sont dans le réseau.
  await expect(page.getByTestId('zone-meta')).toContainText('2 itinéraires', {
    timeout: 15_000,
  })
  await afficherTousLesReseaux(page)
})

test('la liste montre le réseau, pas ses tronçons', async ({ page }) => {
  const liste = page.getByTestId('itinerary-list')
  await expect(liste.getByRole('button')).toHaveCount(2)
  const ligne = liste.getByRole('button', { name: /Réseau pédestre du Vercors/ })
  await expect(ligne.getByTestId('itineraire-reseau')).toBeVisible()
  // Ni durée ni effort : on ne « fait » pas un réseau en 391 heures.
  await expect(ligne.getByTestId('itineraire-effort')).toHaveCount(0)
  await expect(ligne).not.toContainText('≈')
  // Ni l'avertissement de tracé incomplet, qui serait vrai de tout réseau.
  await expect(ligne.getByRole('img', { name: /Tracé incomplet/ })).toHaveCount(0)
  // Témoin : la boucle nommée garde sa durée.
  await expect(
    liste.getByRole('button', { name: /Boucle du lac/ }).getByTestId('itineraire-effort'),
  ).toBeVisible()
})

test('la fiche d’un réseau ne promet ni durée, ni étapes, ni profil', async ({ page }) => {
  let altimetrie = 0
  let pointsDInteret = 0
  // Les points d'intérêt se demandent à Overpass, comme les tracés : seul le
  // corps de la requête les distingue.
  page.on('request', (requete) => {
    if ((requete.postData() ?? '').includes('amenity')) pointsDInteret += 1
  })
  await page.route('https://data.geopf.fr/altimetrie/**', (route) => {
    altimetrie += 1
    void route.fulfill({ json: { elevations: [] } })
  })

  const fiche = page.getByTestId('itinerary-detail')
  await expect
    .poll(
      async () => {
        if (await fiche.isVisible().catch(() => false)) return true
        await ouvrirOnglet(page, 'progression')
        await page
          .getByTestId('itinerary-list')
          .getByRole('button', { name: /Réseau pédestre du Vercors/ })
          .click({ timeout: 1_500 })
          .catch(() => undefined)
        await page
          .getByTestId('itinerary-card-detail-link')
          .click({ timeout: 1_500 })
          .catch(() => undefined)
        return false
      },
      { timeout: 30_000 },
    )
    .toBe(true)

  await expect(fiche.getByTestId('detail-reseau')).toBeVisible()
  await expect(fiche.getByTestId('detail-effort')).toHaveCount(0)
  await expect(fiche.getByRole('heading', { name: 'Profil altimétrique' })).toHaveCount(0)
  await expect(fiche.getByRole('heading', { name: /Étapes/ })).toHaveCount(0)
  // Ni les trois actions qui n'ont de sens que pour un parcours : un fichier
  // GPX de tronçons mis bout à bout, des centaines de Mo de fond de carte, et
  // « je l'ai fait » pour 1 600 km d'un clic.
  await expect(fiche.getByTestId('itinerary-detail-export')).toHaveCount(0)
  await expect(fiche.getByTestId('itinerary-detail-emporter')).toHaveCount(0)
  await expect(fiche.getByTestId('declare-ouvrir')).toHaveCount(0)
  // Témoin : la fiche est bien montée jusqu'en bas, ses autres actions y sont.
  await expect(fiche.getByRole('button', { name: /Imprimer/ })).toBeVisible()
  // Rien n'est parti à l'altimétrie ni aux points d'intérêt, ni tout de suite
  // ni dans la demi-seconde.
  await page.waitForTimeout(500)
  expect(altimetrie).toBe(0)
  expect(pointsDInteret).toBe(0)
})
