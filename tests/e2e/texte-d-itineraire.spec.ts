import { test, expect, type Page } from '@playwright/test'
import {
  fermerLeGuide,
  mockElevation,
  mockExternalNetwork,
  ouvrirLaFicheDuGr7,
  ouvrirOnglet,
} from './helpers.ts'
import pilat from '../fixtures/overpass/pilat.json' with { type: 'json' }

/*
  Issue #795 — la présentation d'un GR, écrite la nuit, affichée sur sa fiche
  tant que les faits que l'application calcule sont ceux du texte. Le GR 7
  d'essai fait 2,3 km, sous le plancher des 5 km : il est prolongé ici d'une
  piste.
*/
const TEXTE = 'Le GR 7 passe surtout par des pistes, sur 80 % de sa longueur.'
const FAITS = {
  ref: 'GR 7',
  nom: 'GR 7 — Traversée du Pilat',
  km: 7.8,
  depart: null,
  arrivee: null,
  tronconDe: [],
  voiesPourcent: {
    routesEtRues: 20,
    pistesAgricolesOuForestieres: 80
  },
  suitAussi: [],
  croise: [] as string[]
}

function pilatProlonge() {
  const reponse = structuredClone(pilat) as unknown as {
    elements: { id: number; members?: unknown[] }[]
  }
  reponse.elements
    .find((e) => e.id === 1001)!
    .members!.push({
      type: 'way',
      ref: 300,
      role: '',
      geometry: [
        { lat: 45.4, lon: 4.53 },
        { lat: 45.4, lon: 4.6 },
      ],
    })
  return reponse
}

async function ouvrir(page: Page, changer: (faits: { croise: string[] }) => void = () => {}) {
  const overpass = await mockExternalNetwork(page)
  overpass.setFixture(pilatProlonge())
  await mockElevation(page)
  const faits = structuredClone(FAITS)
  changer(faits)
  await page.route('**/data/textes-claude/itineraires.json', (route) =>
    route.fulfill({
      json: { '1001': { cle: '1001', texte: TEXTE, faits, sources: ['© les contributeurs d’OpenStreetMap (ODbL)'] } },
    }),
  )
  await page.goto('/')
  await fermerLeGuide(page)
  await ouvrirOnglet(page, 'carte')
  await page.getByTestId('zone-pilat').click()
  await expect(page.getByTestId('zone-meta')).toContainText('3 itinéraires', { timeout: 15_000 })
  const fichier = page.waitForResponse('**/data/textes-claude/itineraires.json')
  await ouvrirLaFicheDuGr7(page, page.viewportSize()!.width < 800)
  await fichier
}

test('la fiche montre la présentation, son auteur et ses sources', async ({ page }) => {
  await ouvrir(page)
  const texte = page.getByTestId('texte-d-itineraire')
  await expect(texte).toContainText(TEXTE)
  await expect(texte).toContainText('Texte écrit par Claude, une IA')
  await expect(texte).toContainText('OpenStreetMap (ODbL)')
})

test('elle se tait quand un fait a changé', async ({ page }) => {
  await ouvrir(page, (faits) => {
    faits.croise = ['GR 42']
  })
  await expect(page.getByTestId('detail-sol')).toBeVisible()
  await expect(page.getByTestId('texte-d-itineraire')).toHaveCount(0)
})
