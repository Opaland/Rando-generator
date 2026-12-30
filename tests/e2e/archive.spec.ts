import { test, expect } from '@playwright/test'
import {
  afficherTousLesReseaux,
  estAlEcran,
  fermerLeGuide,
  mockExternalNetwork,
  ouvrirOnglet,
} from './helpers.ts'
import { buildZip, gzip } from '../fixtures/zip.ts'

/**
 * Import d'une archive d'export Strava / Garmin (issue #89).
 *
 * C'est ce qui tient lieu de connecteur : l'API Strava impose un secret
 * OAuth, qui ne peut pas vivre dans une application statique sans être
 * publié. L'utilisateur exporte ses données chez eux et dépose l'archive
 * ici — rien ne sort du navigateur.
 */
function gpxLeLongDuGr7(depart: number, points: number): string {
  const lat = 45.4 + 15 / 111_195
  const trkpts: string[] = []
  for (let i = 0; i < points; i += 1) {
    const lon = (4.5 + (depart + i) * 0.0002).toFixed(6)
    trkpts.push(`<trkpt lat="${lat}" lon="${lon}"><ele>${800 + (i % 30)}</ele></trkpt>`)
  }
  return `<?xml version="1.0"?><gpx version="1.1" xmlns="http://www.topografix.com/GPX/1/1"><trk><trkseg>${trkpts.join('')}</trkseg></trk></gpx>`
}

test('une archive d’export s’ouvre sur l’appareil et livre ses traces', async ({
  page,
}) => {
  await mockExternalNetwork(page)
  await page.goto('/')

  await page.getByTestId('zone-pilat').click()
  await expect(page.getByTestId('zone-meta')).toContainText('3 itinéraires', {
    timeout: 15_000,
  })
  await afficherTousLesReseaux(page)

  const archive = await buildZip([
    { nom: 'activities/1001.gpx', contenu: gpxLeLongDuGr7(0, 76) },
    {
      nom: 'activities/1002.gpx.gz',
      contenu: await gzip(gpxLeLongDuGr7(75, 76)),
      methode: 0,
    },
    { nom: 'profile.csv', contenu: 'nom,prenom\nBernard,Test' },
    { nom: 'media/photo.jpg', contenu: 'pas une trace', methode: 0 },
  ])

  await page.getByTestId('gpx-input').setInputFiles({
    name: 'export_strava.zip',
    mimeType: 'application/zip',
    buffer: Buffer.from(archive),
  })

  // Les deux traces sortent de l'archive, dossier et .gz retirés du nom.
  await expect(page.getByTestId('tracks-list')).toContainText('1001.gpx')
  await expect(page.getByTestId('tracks-list')).toContainText('1002.gpx')
  // Ensemble, elles couvrent le GR 7 comme le ferait un seul fichier.
  await expect(page.getByTestId('global-pct')).toHaveText('55,3 %')
  // Le CSV et la photo ne sont pas des erreurs : ils ne nous concernent pas.
  await expect(page.getByTestId('gpx-errors')).toHaveCount(0)
})

test('une archive sans trace le dit, au lieu de ne rien faire', async ({
  page,
}) => {
  await mockExternalNetwork(page)
  await page.goto('/')

  const archive = await buildZip([
    { nom: 'profile.csv', contenu: 'nom,prenom' },
  ])
  await page.getByTestId('gpx-input').setInputFiles({
    name: 'export_vide.zip',
    mimeType: 'application/zip',
    buffer: Buffer.from(archive),
  })

  await expect(page.getByTestId('gpx-errors')).toContainText(/aucun fichier GPX/i)
})

/*
  #910 : 1 693 km de vélo entraient dans « ce que j'ai marché ». Un export
  Strava dit le sport de chaque activité : ce qu'on reconnaît comme un autre
  sport n'est pas importé, et l'écran le dit en le comptant.
*/
test.describe('au téléphone (390 × 844, au doigt)', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })

  test('un export Strava laisse le vélo de côté et le dit', async ({ page }) => {
    await mockExternalNetwork(page)
    await page.goto('/')
    await fermerLeGuide(page)
    await ouvrirOnglet(page, 'sorties')

    const archive = await buildZip([
      {
        nom: 'activities.csv',
        contenu: [
          'Activity ID,Activity Date,Activity Name,Activity Type,Filename',
          '1,x,Tour du lac,Hike,activities/1.gpx',
          '2,x,Boulot,Ride,activities/2.gpx',
          '3,x,Retour,Ride,activities/3.gpx',
        ].join('\n'),
      },
      { nom: 'activities/1.gpx', contenu: gpxLeLongDuGr7(0, 76) },
      { nom: 'activities/2.gpx', contenu: gpxLeLongDuGr7(75, 76) },
      { nom: 'activities/3.gpx', contenu: gpxLeLongDuGr7(150, 76) },
    ])
    await page.getByTestId('gpx-input').setInputFiles({
      name: 'export.zip',
      mimeType: 'application/zip',
      buffer: Buffer.from(archive),
    })

    await expect(page.getByTestId('tracks-list')).toContainText('Tour du lac')
    await expect(page.getByTestId('tracks-list')).not.toContainText('Boulot')
    await expect(page.getByTestId('gpx-avis')).toContainText(
      '2 activités d’un autre sport n’ont pas été importées (2 × Ride)',
    )
    await expect.poll(() => estAlEcran(page, 'gpx-avis')).toBe(true)
    // Un choix, pas une panne : pas dans le cadre des erreurs.
    await expect(page.getByTestId('gpx-errors')).toHaveCount(0)
    await page.screenshot({ path: process.env.CAPTURE_910 ?? 'test-results/sport.png' })

    // Étiquetée « Ride » par erreur, une randonnée se reprend (#963).
    await page.getByTestId('gpx-revoir-ecartees').click()
    const deCote = page.getByTestId('gpx-doublons')
    await expect(deCote).toContainText('Boulot')
    await expect(page.getByTestId('gpx-revoir-ecartees')).toHaveCount(0)
    await expect(page.getByTestId('gpx-retours-ok')).toBeFocused()
    await deCote
      .getByRole('listitem')
      .filter({ hasText: 'Retour' })
      .getByRole('button', { name: 'Importer quand même' })
      .click()
    await expect(page.getByTestId('tracks-list')).toContainText('Retour')
    await expect(page.getByTestId('tracks-list')).not.toContainText('Boulot')
  })
})
