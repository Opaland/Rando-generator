import { test, expect } from '@playwright/test'
import {
  buildGpx,
  estAlEcran,
  fermerLeGuide,
  mockBoucles,
  mockExternalNetwork,
  ouvrirOnglet,
} from './helpers.ts'

/**
 * #769 — « 1 sortie importée. » s'effaçait au bout de quatre secondes, et le
 * chiffre était dans un autre onglet.
 */
test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })

const trace = { name: 'gr7.gpx', mimeType: 'application/gpx+xml', buffer: Buffer.from(buildGpx(15)) }

test('après un import, on lit ce qui a avancé et on y va d’un geste', async ({ page }) => {
  await mockExternalNetwork(page)
  await page.goto('/')
  await fermerLeGuide(page)
  await ouvrirOnglet(page, 'carte')
  await page.getByTestId('zone-pilat').click()
  await expect(page.getByTestId('zone-meta')).toBeAttached({ timeout: 15_000 })

  await ouvrirOnglet(page, 'sorties')
  await page.getByTestId('gpx-input').setInputFiles(trace)
  const dit = page.getByTestId('gpx-import-success')
  await expect(dit).toContainText(/1 sortie importée : .+ de plus sur les itinéraires de la zone/)
  await expect.poll(() => estAlEcran(page, 'import-voir-progression')).toBe(true)

  // Le chiffre annoncé est celui qu'on trouve en arrivant.
  const pct = /parcourue à (\S+\s%)/.exec((await dit.textContent()) ?? '')?.[1] ?? 'aucun'
  await page.getByTestId('import-voir-progression').tap()
  await expect(page.getByTestId('global-pct')).toHaveText(pct)
})

test('sans zone, il dit ce qui manque pour lire un chiffre', async ({ page }) => {
  await mockExternalNetwork(page)
  await page.goto('/')
  await fermerLeGuide(page)
  await ouvrirOnglet(page, 'sorties')
  await page.getByTestId('gpx-input').setInputFiles(trace)
  await expect(page.getByTestId('gpx-import-success')).toContainText('Choisissez une zone')
  await expect(page.getByTestId('import-voir-progression')).toHaveCount(0)
})

test('la première vraie trace après l’exemple est annoncée', async ({ page }) => {
  // L'import retire les trois sorties de l'exemple : compté par différence,
  // il en restait « −2 », et rien ne se disait.
  await mockExternalNetwork(page)
  await mockBoucles(page)
  await page.goto('/')
  await page.getByTestId('voir-un-exemple').click()
  await expect(page.getByTestId('demo-banner')).toBeVisible({ timeout: 10_000 })
  await ouvrirOnglet(page, 'sorties')
  await page.getByTestId('gpx-input').setInputFiles(trace)
  await expect(page.getByTestId('gpx-import-success')).toContainText('1 sortie importée')
})
