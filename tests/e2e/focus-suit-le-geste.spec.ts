import { test, expect, type Locator, type Page } from '@playwright/test'
import {
  buildGpx,
  fermerLeGuide,
  installerGeolocalisationPilotee,
  mockElevation,
  mockExternalNetwork,
  ouvrirLaFicheDuGr7,
  ouvrirOnglet,
  afficherTousLesReseaux,
} from './helpers.ts'

/**
 * Au clavier, le focus suit le geste (WCAG 2.4.3).
 *
 * Relevé le 30/12 en activant un à un, à Entrée, les boutons de chaque
 * onglet, de la fiche et du tracé : neuf gestes laissaient le focus sur
 * `BODY`, et la tabulation repartait du haut de la page. Tous retirent le
 * bouton activé, ou le ferment avec le panneau qui le porte.
 */

/** Ce qui a le focus, par son `data-testid`, ou sa balise. */
const auFocus = (page: Page) =>
  page.evaluate(() => {
    const actif = document.activeElement
    if (actif?.classList.contains('maplibregl-canvas')) return 'carte'
    return actif?.getAttribute('data-testid') ?? actif?.tagName ?? 'rien'
  })

async function activer(page: Page, bouton: Locator): Promise<void> {
  await bouton.focus()
  await page.keyboard.press('Enter')
}

async function chargerLePilat(page: Page): Promise<void> {
  await mockExternalNetwork(page)
  await mockElevation(page)
  await page.goto('/')
  await fermerLeGuide(page)
  await page.getByTestId('zone-pilat').click()
  await expect(page.getByTestId('zone-meta')).toContainText('itinéraires', { timeout: 15_000 })
}

for (const [nom, width, height] of [['téléphone', 390, 844], ['bureau', 1280, 800]] as const) {
  const compact = width < 800
  test.describe(nom, () => {
    test.use({ viewport: { width, height }, hasTouch: compact })

    test('démarrer, mettre en pause, reprendre : le focus passe au bouton suivant', async ({ page }) => {
      await installerGeolocalisationPilotee(page)
      await chargerLePilat(page)
      await activer(page, page.getByTestId('demarrer-rapide'))
      await expect.poll(() => auFocus(page)).toBe('sortie-pause')
      await page.keyboard.press('Enter')
      await expect.poll(() => auFocus(page)).toBe('sortie-reprendre')
      await page.keyboard.press('Enter')
      await expect.poll(() => auFocus(page)).toBe('sortie-pause')
      await activer(page, page.getByTestId('sortie-abandonner'))
      await expect.poll(() => auFocus(page)).toBe('sortie-abandonner-confirm')
      await page.keyboard.press('Enter')
      await expect.poll(() => auFocus(page)).toBe('sortie-demarrer')
      await page.keyboard.press('Enter')
      await expect.poll(() => auFocus(page)).toBe('sortie-pause')
    })

    test('déclarer un parcours puis le retirer', async ({ page }) => {
      await chargerLePilat(page)
      await afficherTousLesReseaux(page)
      await ouvrirLaFicheDuGr7(page, compact)
      await activer(page, page.getByTestId('declare-ouvrir'))
      await expect.poll(() => auFocus(page)).toBe('declare-date')
      await activer(page, page.getByTestId('declare-annuler'))
      await expect.poll(() => auFocus(page)).toBe('declare-ouvrir')
      await page.keyboard.press('Enter')
      await activer(page, page.getByTestId('declare-valider'))
      await expect.poll(() => auFocus(page)).toBe('declare-retirer')
      await page.keyboard.press('Enter')
      await expect.poll(() => auFocus(page)).toBe('declare-retirer-confirm')
      await page.keyboard.press('Enter')
      await expect.poll(() => auFocus(page)).toBe('declare-ouvrir')
    })

    test('supprimer une sortie laisse le focus dans la liste', async ({ page }) => {
      await chargerLePilat(page)
      await ouvrirOnglet(page, 'sorties')
      await page.getByTestId('gpx-input').setInputFiles({
        name: 'sortie.gpx',
        mimeType: 'application/gpx+xml',
        buffer: Buffer.from(buildGpx(5)),
      })
      const supprimer = page.getByRole('button', { name: 'Supprimer la sortie sortie.gpx', exact: true })
      await activer(page, supprimer)
      await page.keyboard.press('Enter')
      await expect(page.getByTestId('track-toggle-sortie.gpx')).toHaveCount(0)
      await expect
        .poll(() =>
          page.evaluate(() => document.activeElement?.closest('[data-testid="sidebar"]') !== null),
        )
        .toBe(true)
    })

    test('chercher l’eau rend le focus au filtre qui remplace le bouton', async ({ page }) => {
      await chargerLePilat(page)
      await ouvrirOnglet(page, 'progression')
      const chercher = page.getByTestId('list-charger-pois')
      if (!(await chercher.isVisible())) {
        await page.getByTestId('discovery-filters').locator('summary').first().click()
      }
      await activer(page, chercher)
      await expect(page.getByTestId('list-eau')).toBeVisible({ timeout: 15_000 })
      await expect.poll(() => auFocus(page)).toBe('list-eau')
    })
  })
}

test.describe('la feuille se replie sur ce qu’on y active', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true })

  test('choisir un itinéraire mène à sa carte, et la fermer à la poignée', async ({ page }) => {
    await chargerLePilat(page)
    await afficherTousLesReseaux(page)
    const ligne = page.getByTestId('itinerary-list').getByRole('button', { name: /GR 7/ }).first()
    await activer(page, ligne)
    await expect.poll(() => auFocus(page)).toBe('itinerary-card-detail-link')
    await page.keyboard.press('Enter')
    await expect.poll(() => auFocus(page)).toBe('itinerary-detail')
    await page.keyboard.press('Escape')
    // Échap ferme la fiche et la carte : reste la poignée, qui rouvre la liste.
    await expect.poll(() => auFocus(page)).toBe('sheet-handle')
    await page.keyboard.press('Enter')
    await activer(page, ligne)
    await expect.poll(() => auFocus(page)).toBe('itinerary-card-detail-link')
    await activer(page, page.getByTestId('itinerary-card-close'))
    await expect.poll(() => auFocus(page)).toBe('sheet-handle')
  })

  test('« Tracer sur la carte » mène à la carte', async ({ page }) => {
    await chargerLePilat(page)
    await ouvrirOnglet(page, 'sorties')
    await activer(page, page.getByTestId('custom-draw'))
    await expect.poll(() => auFocus(page)).toBe('carte')
  })
})

test('au bureau, replier puis rendre le panneau garde le focus', async ({ page }) => {
  await chargerLePilat(page)
  await activer(page, page.getByTestId('panneau-replier'))
  await expect.poll(() => auFocus(page)).toBe('panneau-rendre')
  await page.keyboard.press('Enter')
  await expect.poll(() => auFocus(page)).toBe('panneau-replier')
})
