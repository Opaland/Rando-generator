import { test, expect } from '@playwright/test'
import pilatFixture from '../fixtures/overpass/pilat.json' with { type: 'json' }
import {
  activerLeGrosTexte,
  estAlEcran,
  fermerLeGuide,
  mockExternalNetwork,
  ouvrirOnglet,
  retenirLaReponse,
} from './helpers.ts'

/**
 * #848 — au téléphone, l'attente d'Overpass (jusqu'à trois minutes par serveur) ne se
 * voyait pas : sous la barre d'onglets feuille ouverte, hors de l'écran
 * feuille repliée. Et la montrer ne doit rien déplacer sous le doigt.
 */
test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })

for (const gros of [false, true]) {
  test(`l’attente d’une zone se voit, sans pousser la liste${gros ? ' (gros texte)' : ''}`, async ({
    page,
  }) => {
    await mockExternalNetwork(page)
    const relacher = await retenirLaReponse(page, '**/api/interpreter', (route) =>
      route.fulfill({ json: pilatFixture }),
    )
    await page.goto('/')
    await fermerLeGuide(page)
    if (gros) await activerLeGrosTexte(page, true)
    await ouvrirOnglet(page, 'carte')

    const zone = page.getByTestId('zone-pilat')
    await zone.scrollIntoViewIfNeeded()
    const avant = await zone.boundingBox()
    await zone.tap()

    await expect.poll(() => estAlEcran(page, 'zone-loading')).toBe(true)
    await expect.poll(() => estAlEcran(page, 'zone-cancel')).toBe(true)
    // Ni sous la poignée, ni par-dessus : la feuille reste manœuvrable.
    await expect.poll(() => estAlEcran(page, 'sheet-handle-texte')).toBe(true)
    expect((await zone.boundingBox())?.y).toBeCloseTo(avant?.y ?? NaN, 0)

    // Repliée pour regarder la carte : la poignée est la seule ligne qui reste.
    const poignee = page.getByTestId('sheet-handle')
    await expect(async () => {
      if ((await poignee.getAttribute('aria-expanded')) === 'true') await poignee.tap()
      await expect(poignee).toHaveAttribute('aria-expanded', 'false', { timeout: 500 })
    }).toPass()
    await expect.poll(() => estAlEcran(page, 'sheet-handle-texte')).toBe(true)
    await expect(poignee).toContainText('Chargement de la zone')

    relacher()
    await expect(poignee).toContainText('% de la zone', { timeout: 15_000 })
  })
}
