import { test, expect } from '@playwright/test'
import { mockExternalNetwork } from './helpers.ts'
// Tenue d'accord avec le format par `tests/unit/extraitDeZone.test.ts`.
import extrait from '../fixtures/extraits/pilat.json' with { type: 'json' }

/**
 * Une zone s'ouvre depuis l'extrait du site, sans Overpass (#915).
 *
 * Les autres parcours couvrent le repli : le site de test n'a pas d'extrait,
 * et leurs zones viennent toutes d'Overpass.
 */
test('une zone s’ouvre sans Overpass, à la date de l’extrait ; « Actualiser » y retourne', async ({
  page,
}) => {
  const overpass = await mockExternalNetwork(page)
  const hier = new Date(Date.now() - 24 * 3_600_000).toISOString()
  await page.route('**/data/zones/pilat.json', (route) =>
    route.fulfill({ json: { ...extrait, zone: { ...extrait.zone, fetchedAt: hier } } }),
  )
  await page.goto('/')
  await page.getByTestId('zone-pilat').click()
  const meta = page.getByTestId('zone-meta')
  await expect(meta).toContainText(`${String(extrait.itineraires.length)} itinéraires`)
  await expect(meta).toContainText(new Date(hier).toLocaleDateString('fr-FR'))
  expect(overpass.count()).toBe(0)

  await page.getByTestId('zone-refresh').click()
  await expect.poll(() => overpass.count()).toBe(1)
})
