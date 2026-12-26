import { test, expect, type Page } from '@playwright/test'
import {
  MIRROR_1,
  MIRROR_2,
  afficherTousLesReseaux,
  fermerLeGuide,
  mockElevation,
  mockExternalNetwork,
  ouvrirOnglet,
} from './helpers.ts'

/*
  Issue #796 — le texte de la nuit sur un GR, affiché dans la fiche sous les
  étapes, et seulement quand ses nombres s'y retrouvent. Un GR de 60 km tout
  droit, un refuge au kilomètre 18.
*/
const LAT = 45
const M = 1 / 111_320
const RELATION = {
  elements: [
    {
      type: 'relation',
      id: 9001,
      tags: { ref: 'GR 99', name: 'GR 99 Test', route: 'hiking', network: 'nwn' },
      members: [
        {
          type: 'way',
          ref: 1,
          geometry: Array.from({ length: 601 }, (_, i) => ({ lat: LAT + i * 100 * M, lon: 4.5 })),
        },
      ],
    },
  ],
}
const REFUGE = {
  elements: [
    { type: 'node', id: 2, lat: LAT + 18_000 * M, lon: 4.5, tags: { tourism: 'alpine_hut', name: 'Refuge du Test' } },
  ],
}

async function ouvrirLeGr(page: Page, texte: string, pointsEnPanne = false): Promise<void> {
  await mockExternalNetwork(page)
  await mockElevation(page)
  for (const miroir of [MIRROR_1, MIRROR_2]) {
    await page.route(miroir, (route) => {
      const points = decodeURIComponent(route.request().postData() ?? '').includes('tourism')
      if (points && pointsEnPanne) return route.fulfill({ status: 500 })
      return route.fulfill({ json: points ? REFUGE : RELATION })
    })
  }
  await page.route('**/data/textes-claude/gr-etapes.json', (route) =>
    route.fulfill({
      json: { '9001': { cle: '9001', texte, faits: {}, sources: ['© les contributeurs d’OpenStreetMap (ODbL)'] } },
    }),
  )
  await page.goto('/')
  await fermerLeGuide(page)
  await ouvrirOnglet(page, 'carte')
  await page.getByTestId('zone-pilat').click()
  await expect(page.getByTestId('zone-meta')).toContainText('1 itinéraire', { timeout: 15_000 })
  await afficherTousLesReseaux(page)
  await page.getByTestId('itinerary-list').getByRole('button', { name: /GR 99/ }).first().click()
  await page.getByTestId('itinerary-card-detail-link').click()
  await expect(page.getByTestId('detail-stages')).toBeVisible()
}

test('la fiche montre le texte de la nuit, dit qu’une IA l’a écrit et cite ses sources', async ({ page }) => {
  await ouvrirLeGr(page, 'La première étape fait 18 km jusqu’au Refuge du Test.')
  const bloc = page.getByTestId('texte-de-gr')
  await bloc.scrollIntoViewIfNeeded()
  await expect(bloc).toContainText('La première étape fait 18 km')
  await expect(bloc).toContainText('Claude, une IA')
  await expect(bloc).toContainText('OpenStreetMap (ODbL)')
})

test('un texte dont un nombre ne correspond plus n’est pas montré', async ({ page }) => {
  const fichier = page.waitForResponse('**/data/textes-claude/gr-etapes.json')
  await ouvrirLeGr(page, 'La première étape fait 25 km.')
  // Le fichier et les points sont arrivés : le verdict est rendu.
  await fichier
  await expect(page.getByTestId('detail-stages')).toContainText('Refuge du Test')
  await expect(page.getByTestId('texte-de-gr')).toHaveCount(0)
})

/*
  Sans points, les étapes se recalculent au kilomètre et aucun couchage n'est
  connu : un texte dont les nombres restent justes nommerait pourtant des
  refuges juste sous « Aucun couchage connu ».
*/
test('rien quand la recherche des couchages a échoué', async ({ page }) => {
  const fichier = page.waitForResponse('**/data/textes-claude/gr-etapes.json')
  await ouvrirLeGr(page, 'Sur 60 km en 3 étapes, vous dormirez au Refuge du Test.', true)
  await fichier
  await expect(page.getByTestId('etapes-explication')).toContainText('Aucun couchage connu', {
    timeout: 30_000,
  })
  await expect(page.getByTestId('texte-de-gr')).toHaveCount(0)
})
