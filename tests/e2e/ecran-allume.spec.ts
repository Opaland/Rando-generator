import { test, expect, type Page } from '@playwright/test'
import {
  emettrePosition,
  estAlEcran,
  fermerLeGuide,
  installerGeolocalisationPilotee,
  mockExternalNetwork,
  ouvrirOnglet,
} from './helpers.ts'

/*
  #913. L'application conseillait de garder l'écran allumé sans rien faire
  pour. Le verrou est simulé : ces tests disent quand il est demandé et ce
  que l'écran affirme. Qu'un vrai téléphone reste allumé se vérifie dehors.
*/
test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })

async function ouvrir(page: Page, accorde: boolean): Promise<void> {
  await page.addInitScript((oui) => {
    const etat = { tenus: 0, demandes: 0 }
    ;(window as unknown as { __ecran: typeof etat }).__ecran = etat
    Object.defineProperty(navigator, 'wakeLock', {
      configurable: true,
      value: {
        request: () => {
          etat.demandes++
          if (!oui) return Promise.reject(new Error('refusé'))
          etat.tenus++
          return Promise.resolve({
            addEventListener: () => undefined,
            release: () => {
              etat.tenus--
              return Promise.resolve()
            },
          })
        },
      },
    })
  }, accorde)
  await mockExternalNetwork(page)
  await installerGeolocalisationPilotee(page)
  await page.goto('/')
  await fermerLeGuide(page)
  await ouvrirOnglet(page, 'sorties')
}

const tenus = (page: Page) =>
  page.evaluate(() => (window as unknown as { __ecran: { tenus: number } }).__ecran.tenus)

test('l’écran est tenu en marche, d’un onglet à l’autre, et rendu à la pause', async ({ page }) => {
  await ouvrir(page, true)
  expect(await tenus(page)).toBe(0)

  await page.getByTestId('sortie-demarrer').tap()
  await emettrePosition(page, { lon: 4.505, lat: 45.4, altitude: 200 })
  await expect.poll(() => tenus(page)).toBe(1)
  const dit = page.getByTestId('sortie-ecran-tenu')
  await expect(dit).toContainText('demandé à l’écran de rester allumé')
  await dit.scrollIntoViewIfNeeded()
  await expect.poll(() => estAlEcran(page, 'sortie-ecran-tenu')).toBe(true)

  // Regarder la carte en marchant ne doit pas le rendre.
  await ouvrirOnglet(page, 'carte')
  expect(await tenus(page)).toBe(1)
  await ouvrirOnglet(page, 'sorties')

  await page.getByTestId('sortie-pause').tap()
  await expect.poll(() => tenus(page)).toBe(0)
  await expect(dit).toHaveCount(0)
})

test('verrou refusé : l’écran le dit, et la sortie s’enregistre quand même', async ({ page }) => {
  await ouvrir(page, false)
  await page.getByTestId('sortie-demarrer').tap()
  await emettrePosition(page, { lon: 4.505, lat: 45.4, altitude: 200 })
  await expect(page.getByTestId('sortie-ecran-tenu')).toContainText('peut s’éteindre')
  expect(
    await page.evaluate(
      () => (window as unknown as { __ecran: { demandes: number } }).__ecran.demandes,
    ),
  ).toBeGreaterThan(0)
  await expect(page.getByTestId('sortie-pause')).toBeVisible()
})
