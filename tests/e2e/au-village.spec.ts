import { test, expect, type Page } from '@playwright/test'
import {
  estAlEcran,
  fermerLeGuide,
  mockElevation,
  mockExternalNetwork,
  ouvrirLaFicheDuGr7,
  ouvrirOnglet,
} from './helpers.ts'

/**
 * #285 — ce qu'il y a au village, à la demande, sur la fiche. La réponse
 * d'essai est posée sur le GR 7 de la réponse de zone.
 */
const requetes: string[] = []

async function ouvrirLaFiche(page: Page, repondre: (essai: number) => { status?: number; json?: unknown }) {
  requetes.length = 0
  await mockExternalNetwork(page)
  await mockElevation(page)
  await page.route('**/api/interpreter', async (route) => {
    const ql = new URLSearchParams(route.request().postData() ?? '').get('data') ?? ''
    if (!ql.includes('townhall')) return route.fallback()
    requetes.push(ql)
    return route.fulfill(repondre(requetes.length))
  })
  await page.goto('/')
  await fermerLeGuide(page)
  await ouvrirOnglet(page, 'carte')
  await page.getByTestId('zone-pilat').click()
  await expect(page.getByTestId('zone-meta')).toContainText('3 itinéraires', { timeout: 15_000 })
  await ouvrirLaFicheDuGr7(page, page.viewportSize()!.width < 800)
}

/** Des services au premier point que la requête nomme, donc sur le tracé. */
function reponse() {
  const [, lat, lon] = /around:\d+,([\d.]+),([\d.]+)/.exec(requetes.at(-1) ?? '') ?? []
  const ici = { lat: Number(lat), lon: Number(lon) }
  const n = (id: number, tags: Record<string, string>) => ({
    type: 'node', id, ...ici, tags, timestamp: '2026-03-12T10:00:00Z',
  })
  return {
    elements: [
      n(1, { place: 'village', name: 'Pélussin' }),
      n(2, { shop: 'bakery', name: 'Le Fournil', opening_hours: 'Tu-Su 07:00-19:00', phone: '+33 4 00 00 00 00' }),
      n(3, { amenity: 'townhall', name: 'Mairie de Pélussin' }),
      ...[4, 5, 6, 7, 8, 9].map((id) => n(id, { amenity: 'restaurant', name: `Table ${String(id)}` })),
    ],
  }
}

for (const largeur of [390, 1280]) {
  test.describe(`à ${largeur} px`, () => {
    test.use({ viewport: { width: largeur, height: 844 }, hasTouch: largeur < 800 })

    test('les services se demandent d’un geste, et se lisent village par village', async ({ page }) => {
      await ouvrirLaFiche(page, () => ({ json: reponse() }))
      // Rien ne part à l'ouverture de la fiche.
      await expect(page.getByTestId('detail-poi-list')).toBeVisible({ timeout: 15_000 })
      expect(requetes).toHaveLength(0)

      const bouton = page.getByTestId('village-chercher')
      await bouton.focus()
      await page.keyboard.press('Enter')
      const village = page.getByTestId('village')
      await expect(village).toHaveCount(1)
      await expect(village.locator('summary')).toContainText('Pélussin')
      await expect(village.locator('summary')).toContainText('ravitaillement, où manger, mairie')
      await expect(page.getByTestId('village-bilan')).toContainText('téléphonez avant de compter dessus')
      // Le bouton est parti : le focus reste dans la section.
      await expect(page.getByRole('heading', { name: 'Au village' })).toBeFocused()

      await village.locator('summary').click()
      const boulangerie = village.getByText('Le Fournil')
      await boulangerie.scrollIntoViewIfNeeded()
      await expect
        .poll(() =>
          boulangerie.evaluate((el) => {
            const r = el.getBoundingClientRect()
            return el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))
          }),
        )
        .toBe(true)
      await expect(village).toContainText('annoncé ouvert Tu-Su 07:00-19:00 · +33 4 00 00 00 00 · relevé le 12/03/2026')
      // Quatre tables écrites, deux comptées : la mairie n'est pas enterrée.
      await expect(village).toContainText('et 2 autres')
      await expect(village.getByText('Mairie de Pélussin')).toBeVisible()
      expect(requetes).toHaveLength(1)

      const debord = await village.evaluate((el) => el.scrollWidth - el.clientWidth)
      expect(debord).toBeLessThanOrEqual(0)
    })
  })
}

test('un serveur qui refuse se dit, et la recherche se relance', async ({ page }) => {
  // Deux miroirs refusent, puis tout répond.
  await ouvrirLaFiche(page, (essai) => (essai <= 2 ? { status: 429 } : { json: reponse() }))
  await page.getByTestId('village-chercher').click()
  await expect(page.getByTestId('village-erreur')).toContainText('Recherche impossible')
  await expect.poll(async () => {
    await page.getByTestId('village-chercher').scrollIntoViewIfNeeded()
    return estAlEcran(page, 'village-chercher')
  }).toBe(true)
  await page.getByTestId('village-chercher').click()
  await expect(page.getByTestId('village')).toHaveCount(1)
  await expect(page.getByTestId('village-erreur')).toHaveCount(0)
})

/** Un GR de 60 km, trois étapes de 20 : le seul commerce est au km 30 (#1135). */
const GR_LONG = {
  elements: [
    {
      type: 'relation',
      id: 2001,
      tags: { type: 'route', route: 'hiking', network: 'nwn', ref: 'GR 7', name: 'Traversée' },
      members: [
        {
          type: 'way',
          ref: 900,
          role: '',
          geometry: Array.from({ length: 61 }, (_, i) => ({ lat: 45.4, lon: 4.5 + i / 78 })),
        },
      ],
    },
  ],
}
const AU_MILIEU = {
  elements: [
    { type: 'node', id: 1, lat: 45.4, lon: 4.5 + 30 / 78, tags: { place: 'village', name: 'Mi-Chemin' } },
    { type: 'node', id: 2, lat: 45.4, lon: 4.5 + 30 / 78, tags: { shop: 'bakery', name: 'Le Fournil' } },
  ],
}

for (const largeur of [390, 1280]) {
  test.describe(`emporté, à ${String(largeur)} px`, () => {
    test.use({ viewport: { width: largeur, height: 844 }, hasTouch: largeur < 800 })

    test('les commerces reviennent sans réseau, datés, et chaque étape dit si elle ravitaille (#1135)', async ({ page }) => {
      let reseau = true
      const overpass = await mockExternalNetwork(page)
      overpass.setFixture(GR_LONG)
      await mockElevation(page)
      // Le service worker est doublé : ce test ne parle pas de tuiles.
      await page.addInitScript(() => {
        Object.defineProperty(navigator.serviceWorker, 'controller', {
          configurable: true,
          get: () => ({ postMessage: () => undefined }),
        })
      })
      await page.route('**/api/interpreter', async (route) => {
        if (!reseau) return route.abort('failed')
        const ql = new URLSearchParams(route.request().postData() ?? '').get('data') ?? ''
        return ql.includes('townhall') ? route.fulfill({ json: AU_MILIEU }) : route.fallback()
      })
      await page.goto('/')
      await fermerLeGuide(page)
      await ouvrirOnglet(page, 'carte')
      await page.getByTestId('zone-pilat').click()
      await expect(page.getByTestId('zone-meta')).toContainText('1 itinéraire', { timeout: 15_000 })
      await ouvrirLaFicheDuGr7(page, largeur < 800)

      const lignes = page.getByTestId('etape-ravitaillement')
      await expect(page.getByTestId('detail-stages').locator('li')).toHaveCount(3)
      await expect(lignes).toHaveCount(0)
      await page.getByTestId('itinerary-detail-emporter').click()
      const attendu = ['Aucun ravitaillement connu', 'Ravitaillement : Mi-Chemin', 'Aucun ravitaillement connu']
      await expect(lignes).toHaveText(attendu.map((t) => new RegExp(`^\\s*${t}$`)))
      await expect(page.getByTestId('village-garde')).toHaveCount(0)

      // Le réseau tombe ; l'application est rechargée, la fiche rouverte.
      reseau = false
      await page.reload()
      await ouvrirLaFicheDuGr7(page, largeur < 800)
      const garde = page.getByTestId('village-garde')
      await garde.scrollIntoViewIfNeeded()
      await expect.poll(() => estAlEcran(page, 'village-garde')).toBe(true)
      await expect(garde).toContainText('(aujourd’hui)')
      await expect(page.getByTestId('village').locator('summary')).toContainText('Mi-Chemin')
      await expect(lignes).toHaveText(attendu.map((t) => new RegExp(`^\\s*${t}$`)))
      const deuxieme = lignes.nth(1)
      await deuxieme.scrollIntoViewIfNeeded()
      await expect(deuxieme).toBeInViewport()

      // Une nouvelle recherche qui échoue ne retire pas ce qu'on avait.
      await page.getByTestId('village-chercher').click()
      await expect(page.getByTestId('village-erreur')).toBeVisible()
      await expect(page.getByTestId('village')).toHaveCount(1)
    })
  })
}
