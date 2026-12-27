import { test, expect, type Page } from '@playwright/test'
import { fermerLeGuide, mockExternalNetwork, ouvrirOnglet, waitForMapReady } from './helpers.ts'

/**
 * #815 — au téléphone, le centre de la carte est sous la feuille : « + »
 * zoomait autour de lui et sortait de la zone qu'on venait de choisir.
 */
interface Carte {
  isMoving: () => boolean
  getZoom: () => number
  project: (p: [number, number]) => { x: number; y: number }
  unproject: (p: [number, number]) => { lng: number; lat: number }
  getContainer: () => HTMLElement
}

/** Le milieu de la carte libre : au-dessus de la feuille ou du crédit. */
const milieuVisible = (page: Page) =>
  page.evaluate(() => {
    const map = (window as unknown as { __sentiersMap: Carte }).__sentiersMap
    const carte = map.getContainer().getBoundingClientRect()
    const feuille = document.querySelector('[data-testid="sidebar"]')?.getBoundingClientRect()
    const barre = feuille && feuille.width > carte.width * 0.8
    const y = ((barre ? feuille.top : carte.bottom) - carte.top) / 2
    const lieu = map.unproject([carte.width / 2, y])
    return { lieu: [lieu.lng, lieu.lat] as [number, number], y, zoom: map.getZoom() }
  })

const positionDe = (page: Page, lieu: [number, number]) =>
  page.evaluate((l) => {
    const map = (window as unknown as { __sentiersMap: Carte }).__sentiersMap
    return map.isMoving() ? null : { ...map.project(l), zoom: map.getZoom() }
  }, lieu)

for (const ecran of [
  { nom: 'téléphone, feuille à mi-hauteur', width: 390, height: 844, isMobile: true },
  { nom: 'bureau', width: 1280, height: 800, isMobile: false },
]) {
  test.describe(ecran.nom, () => {
    test.use({
      viewport: { width: ecran.width, height: ecran.height },
      hasTouch: ecran.isMobile,
      isMobile: ecran.isMobile,
    })

    test('trois « + » gardent ce qu’on regardait au milieu de l’écran', async ({ page }) => {
      await mockExternalNetwork(page)
      await page.goto('/')
      await waitForMapReady(page)
      await fermerLeGuide(page)
      await ouvrirOnglet(page, 'carte')
      await page.getByTestId('zone-pilat').click()
      await expect(page.getByTestId('zone-meta')).toBeAttached({ timeout: 15_000 })
      // Le cadrage et la feuille se posent avant qu'on zoome.
      await expect
        .poll(async () => {
          const a = await milieuVisible(page)
          await page.waitForTimeout(300)
          const b = await milieuVisible(page)
          return a.zoom === b.zoom && a.y === b.y && a.lieu[1] === b.lieu[1]
        })
        .toBe(true)

      const avant = await milieuVisible(page)
      for (let i = 1; i <= 3; i++) {
        await page.locator('.maplibregl-ctrl-zoom-in').click()
        await expect
          .poll(async () => (await positionDe(page, avant.lieu))?.zoom ?? 0)
          .toBeGreaterThan(avant.zoom + i - 0.1)
      }
      const apres = await positionDe(page, avant.lieu)
      // Resté dans la partie visible. Huit fois plus près, un écart de quelques
      // pixels au départ (le crédit, au-dessus de la feuille) en vaut huit fois plus.
      expect(apres?.y ?? -1).toBeGreaterThan(0)
      expect(apres?.y ?? Infinity).toBeLessThan(2 * avant.y)
    })
  })
}

test.describe('« Ma position », au téléphone', () => {
  const ICI = { longitude: 4.55, latitude: 45.38 }
  test.use({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
    permissions: ['geolocation'],
    geolocation: ICI,
  })

  test('se pose au milieu de ce qu’on voit, et y reste quand on zoome', async ({ page }) => {
    // Centrée sur la carte entière, elle glissait sous la feuille à chaque
    // « + » : 392, 446, 554, puis 770 px pour une limite visible à 676.
    await mockExternalNetwork(page)
    await page.goto('/')
    await waitForMapReady(page)
    await fermerLeGuide(page)
    await ouvrirOnglet(page, 'carte')
    await page.getByTestId('zone-pilat').click()
    await expect(page.getByTestId('zone-meta')).toBeAttached({ timeout: 15_000 })
    await page.getByTestId('locate-toggle').click()

    // Le recentrage est fini quand le zoom est celui qu'il demande.
    const ici: [number, number] = [ICI.longitude, ICI.latitude]
    await expect.poll(async () => (await positionDe(page, ici))?.zoom ?? 0).toBeGreaterThan(14.9)
    for (let i = 1; i <= 3; i++) {
      await page.locator('.maplibregl-ctrl-zoom-in').click()
      await expect
        .poll(async () => (await positionDe(page, ici))?.zoom ?? 0)
        .toBeGreaterThan(15 + i - 0.1)
    }
    const { y } = await milieuVisible(page)
    const pose = await positionDe(page, ici)
    expect(pose?.y ?? -1).toBeGreaterThan(0)
    expect(pose?.y ?? Infinity).toBeLessThan(2 * y)
  })
})
