import { expect, test, type Page } from '@playwright/test'
import {
  afficherTousLesReseaux,
  estAlEcran,
  fermerLeGuide,
  installerGeolocalisationPilotee,
  mockElevation,
  mockExternalNetwork,
  ouvrirLaFicheDuGr7,
  ouvrirOnglet,
} from './helpers.ts'

/**
 * Le signal GPS qui manque, vu depuis la carte (#954) : le suivi cherche
 * encore, le dernier point est ancien, et la sortie en cours n'avertissait que
 * sous l'onglet « Sorties ».
 */
test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })

type Geo = { __sentiersGeo: { echouer: (code: number) => void; emettre: (p: unknown) => void } }

const perdre = (page: Page, code: number) =>
  page.evaluate((c) => {
    ;(window as unknown as Geo).__sentiersGeo.echouer(c)
  }, code)

const situer = (page: Page) =>
  page.evaluate(() => {
    ;(window as unknown as Geo).__sentiersGeo.emettre({
      lon: 4.6,
      lat: 45.4,
      altitude: null,
      precisionMetres: 8,
      instant: Date.now(),
    })
  })

test.beforeEach(async ({ page }) => {
  await mockExternalNetwork(page)
  await installerGeolocalisationPilotee(page)
  await page.goto('/')
  await fermerLeGuide(page)
})

test('« Ma position » dit qu’elle cherche encore, et que le point est ancien', async ({ page }) => {
  await page.getByTestId('locate-toggle').click()
  await situer(page)
  await expect(page.getByTestId('geo-accuracy')).toHaveText('± 8 m')

  await perdre(page, 3)
  await expect(page.getByTestId('geo-error')).toContainText('La recherche continue')
  await expect.poll(() => estAlEcran(page, 'geo-error')).toBe(true)
  await expect(page.getByTestId('geo-accuracy')).toContainText('Dernière position connue, ± 8 m')
  await expect(page.getByTestId('locate-toggle')).toHaveAttribute('aria-pressed', 'true')
  await expect.poll(() => estAlEcran(page, 'locate-toggle')).toBe(true)
  await page.screenshot({ path: 'test-results/position-ancienne.png' })

  await situer(page)
  await expect(page.getByTestId('geo-error')).toHaveCount(0)
  await expect(page.getByTestId('geo-accuracy')).toHaveText('± 8 m')
})

test('pendant une sortie, la carte dit que le signal manque', async ({ page }) => {
  await ouvrirOnglet(page, 'sorties')
  await page.getByTestId('sortie-demarrer').click()
  await ouvrirOnglet(page, 'carte')
  await expect(page.getByTestId('signal-perdu-carte')).toHaveCount(0)

  await perdre(page, 2)
  await expect(page.getByTestId('signal-perdu-carte')).toContainText('La sortie continue')
  await expect.poll(() => estAlEcran(page, 'signal-perdu-carte')).toBe(true)
  await page.screenshot({ path: 'test-results/signal-perdu-carte.png' })

  // Sous « Sorties », l'alerte complète suffit : une seule à la fois.
  await ouvrirOnglet(page, 'sorties')
  await expect(page.getByTestId('sortie-erreur')).toBeVisible()
  await expect(page.getByTestId('signal-perdu-carte')).toHaveCount(0)

  await ouvrirOnglet(page, 'carte')
  await situer(page)
  await expect(page.getByTestId('signal-perdu-carte')).toHaveCount(0)
})

test('panneau replié sur « Sorties », la carte le dit aussi', async ({ page }) => {
  await page.getByTestId('demarrer-rapide').click()
  await expect(page.getByTestId('sortie-pause')).toBeVisible()
  await perdre(page, 2)
  await expect(page.getByTestId('sortie-erreur')).toBeVisible()
  await expect(page.getByTestId('signal-perdu-carte')).toHaveCount(0)

  const poignee = page.getByTestId('sheet-handle')
  await expect(async () => {
    if ((await poignee.getAttribute('aria-expanded')) === 'true') await poignee.click()
    await expect(poignee).toHaveAttribute('aria-expanded', 'false', { timeout: 500 })
  }).toPass()
  await expect.poll(() => estAlEcran(page, 'signal-perdu-carte')).toBe(true)
})

test.describe('petit téléphone, fiche ouverte (320 × 480)', () => {
  test.use({ viewport: { width: 320, height: 480 } })

  test('le signal perdu se dit, sans monter sur le zoom', async ({ page }) => {
    await mockElevation(page)
    await ouvrirOnglet(page, 'sorties')
    await page.getByTestId('sortie-demarrer').click()
    await ouvrirOnglet(page, 'carte')
    await page.getByTestId('zone-pilat').click()
    await page.getByTestId('zone-meta').waitFor({ state: 'attached' })
    await afficherTousLesReseaux(page)
    await ouvrirLaFicheDuGr7(page, true)
    await perdre(page, 2)

    await expect.poll(() => estAlEcran(page, 'signal-perdu-carte')).toBe(true)
    await page.screenshot({ path: 'test-results/signal-perdu-fiche.png' })
    const avis = await page.getByTestId('signal-perdu-carte').boundingBox()
    const zoom = await page.locator('.maplibregl-ctrl-zoom-in').boundingBox()
    expect((avis?.x ?? 999) + (avis?.width ?? 0)).toBeLessThanOrEqual(zoom?.x ?? 0)
  })
})
