import { test, expect } from '@playwright/test'
import {
  activerLeGrosTexte,
  buildGpx,
  estAlEcran,
  fermerLeGuide,
  mockExternalNetwork,
  ouvrirOnglet,
} from './helpers.ts'

/*
  #918. Après 340 km marchés en 40 sorties, le chiffre le plus gros de
  l'écran était « 1,5 % de la zone » : juste, mais il ne répondait pas à
  « qu'ai-je fait ? ». Décision du 26/12 : la distance de toutes les
  sorties passe devant ; le pourcentage mesuré suit, inchangé.

  Ce test ne juge pas la beauté de l'ordre : il tient ce qui se mesure —
  lequel est peint au-dessus, lequel est écrit le plus gros.
*/
test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })

async function ouvrirLePilat(page: import('@playwright/test').Page): Promise<void> {
  await mockExternalNetwork(page)
  await page.goto('/')
  await fermerLeGuide(page)
  await ouvrirOnglet(page, 'carte')
  await page.getByTestId('zone-pilat').click()
  await page.getByTestId('zone-meta').waitFor({ state: 'attached' })
}

function taille(page: import('@playwright/test').Page, testId: string) {
  return page.getByTestId(testId).evaluate((e) => ({
    police: parseFloat(getComputedStyle(e).fontSize),
    haut: e.getBoundingClientRect().top,
  }))
}

test('avec des sorties, leur distance passe devant le pourcentage', async ({
  page,
}) => {
  await ouvrirLePilat(page)
  await ouvrirOnglet(page, 'sorties')
  await page.getByTestId('gpx-input').setInputFiles({
    name: 'gr7.gpx',
    mimeType: 'application/gpx+xml',
    buffer: Buffer.from(buildGpx(15), 'utf-8'),
  })
  // Le même total que « Mes sorties » : une somme, pas deux (§4ter).
  const total = await page.getByTestId('history-totals').innerText()
  await ouvrirOnglet(page, 'progression')

  const marche = page.getByTestId('global-marche')
  const km = /·\s*([\d\s,]+\s*k?m)/.exec(total)?.[1] ?? 'introuvable'
  await expect(marche).toContainText(km)
  // Texte entier : « 1 sorties » ne passe pas, et les deux morceaux ne
  // sont pas collés pour qui lit le texte sans la mise en page.
  await expect(marche).toHaveText(new RegExp(`^${km.replace(/\s/g, '\\s')} en 1 sortie$`))
  await expect.poll(() => estAlEcran(page, 'global-marche')).toBe(true)

  const [m, p] = [await taille(page, 'global-marche-chiffre'), await taille(page, 'global-pct')]
  expect(m.haut).toBeLessThan(p.haut)
  expect(m.police).toBeGreaterThan(p.police)
  // Le pourcentage mesuré est toujours là, avec sa portée.
  await expect(page.getByTestId('global-portee')).toHaveText('de la zone')
  await page.screenshot({ path: process.env.CAPTURE_918 ?? 'test-results/heros.png' })
})

test('sans sortie, pas de « 0 km » : le pourcentage reste le grand chiffre', async ({
  page,
}) => {
  await ouvrirLePilat(page)
  await ouvrirOnglet(page, 'progression')
  await expect(page.getByTestId('global-pct')).toBeVisible()
  await expect(page.getByTestId('global-marche')).toHaveCount(0)
  // « Grand » se mesure : la taille du jeton du grand chiffre, à un dixième
  // près parce qu'il se plafonne sur la largeur du cartouche.
  const attendue = await page.evaluate(() => {
    const racine = getComputedStyle(document.documentElement)
    return parseFloat(racine.getPropertyValue('--texte-heros')) * parseFloat(racine.fontSize)
  })
  const { police } = await taille(page, 'global-pct')
  expect(police).toBeGreaterThan(attendue * 0.9)
  expect(police).toBeLessThanOrEqual(attendue + 0.5)
})

/*
  Le grand chiffre n'est plus le pourcentage : c'est lui qu'il faut mesurer
  au pire — 360 px, gros texte, un total à quatre chiffres, insécable.
*/
test.describe('à 360 px, en gros texte', () => {
  test.use({ viewport: { width: 360, height: 800 }, hasTouch: true, isMobile: true })

  test('un total de plus de mille kilomètres tient sur une ligne', async ({ page }) => {
    await ouvrirLePilat(page)
    await activerLeGrosTexte(page, true)
    await ouvrirOnglet(page, 'sorties')
    // Douze degrés de longitude à 45° de latitude : un peu plus de 900 km
    // l'aller, donc plus de mille avec le retour.
    const points = [-4, 2, 8, 2, -4]
      .map((lon, i) => `<trkpt lat="45" lon="${String(lon)}"><time>2024-05-0${String(i + 1)}T08:00:00Z</time></trkpt>`)
      .join('')
    await page.getByTestId('gpx-input').setInputFiles({
      name: 'long.gpx',
      mimeType: 'application/gpx+xml',
      buffer: Buffer.from(
        `<?xml version="1.0"?><gpx version="1.1" xmlns="http://www.topografix.com/GPX/1/1"><trk><trkseg>${points}</trkseg></trk></gpx>`,
        'utf-8',
      ),
    })
    await ouvrirOnglet(page, 'progression')
    await expect(page.getByTestId('global-marche-chiffre')).toHaveText(/^\d\s\d{3}/)
    // Rien ne déborde ici quoi qu'il arrive : la mise en page coupe un
    // texte trop long plutôt que de sortir du cadre (vu à 12 rem). Ce qui
    // se mesure, c'est donc que le chiffre tient **sur une ligne**.
    await expect
      .poll(() =>
        page.getByTestId('global-marche-chiffre').evaluate((e) => {
          const ligne = parseFloat(getComputedStyle(e).fontSize) * 1.1
          return Math.round(e.getBoundingClientRect().height / ligne)
        }),
      )
      .toBe(1)
  })
})
