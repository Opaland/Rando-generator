import { test, expect, type Page } from '@playwright/test'
import {
  estAlEcran,
  fermerLeGuide,
  mockElevation,
  mockExternalNetwork,
  ouvrirOnglet,
} from './helpers.ts'

/*
  Issue #797 — la présentation d'une zone, écrite la nuit, affichée sous la
  zone ouverte tant que ses comptes n'ont pas changé. Les faits du fichier
  sont ceux de la réponse d'essai : trois itinéraires, dont le GR 7.
*/
const TEXTE = 'OpenStreetMap décrit 3 itinéraires au PNR du Pilat, dont le GR 7.'

async function ouvrirLePilat(page: Page, changer: (faits: { numerosDeGR: string[] }) => void = () => {}) {
  await mockExternalNetwork(page)
  await mockElevation(page)
  const faits = {
    zone: 'PNR du Pilat',
    itinerairesOpenStreetMap: 3,
    parReseau: { internationaux: 0, GR: 1, GRdePays: 1, PR: 1, sansReseauDeclare: 0 },
    numerosDeGR: ['GR 7'],
    reseauDuDepartementMontre: false,
  }
  changer(faits)
  await page.route('**/data/textes-claude/zones.json', (route) =>
    route.fulfill({
      json: { pilat: { cle: 'pilat', texte: TEXTE, faits, sources: ['© les contributeurs d’OpenStreetMap (ODbL)'] } },
    }),
  )
  await page.goto('/')
  await fermerLeGuide(page)
  await ouvrirOnglet(page, 'carte')
  const fichier = page.waitForResponse('**/data/textes-claude/zones.json')
  await page.getByTestId('zone-pilat').click()
  await expect(page.getByTestId('zone-meta')).toContainText('3 itinéraires', { timeout: 15_000 })
  await fichier
}

test('la zone ouverte montre sa présentation, son auteur et ses sources', async ({ page }) => {
  await ouvrirLePilat(page)
  const bloc = page.getByTestId('texte-de-zone')
  await expect(bloc).toContainText(TEXTE)
  await expect(bloc).toContainText('Claude, une IA')
  await expect(bloc).toContainText('OpenStreetMap (ODbL)')
  await bloc.scrollIntoViewIfNeeded()
  await expect.poll(() => estAlEcran(page, 'texte-de-zone')).toBe(true)
})

test('rien quand la zone a changé depuis, même si les nombres du texte y sont encore', async ({ page }) => {
  await ouvrirLePilat(page, (faits) => {
    faits.numerosDeGR = ['GR 7', 'GR 42']
  })
  // Une seconde chance de s'afficher à tort : la zone et le fichier sont là.
  await page.waitForTimeout(500)
  await expect(page.getByTestId('texte-de-zone')).toHaveCount(0)
})
