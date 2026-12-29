import { test, expect, type Page } from '@playwright/test'
import { gunzipSync } from 'node:zlib'
import { afficherTousLesReseaux, mockExternalNetwork, buildGpx, estAlEcran, fermerLeGuide, ouvrirOnglet } from './helpers.ts'

/**
 * Sauvegarde complète (issue #132).
 *
 * Le vrai test n'est pas « le bouton produit un fichier » : c'est « je change
 * d'appareil et je retrouve mes sorties ». On simule l'appareil neuf en
 * effaçant le stockage du navigateur, puis on restaure.
 */
async function telecharger(page: import('@playwright/test').Page) {
  const attente = page.waitForEvent('download')
  await page.getByTestId('backup-export').click()
  const fichier = await attente
  const flux = await fichier.createReadStream()
  const morceaux: Buffer[] = []
  for await (const morceau of flux) morceaux.push(morceau as Buffer)
  return { fichier, contenu: Buffer.concat(morceaux) }
}

test('une sauvegarde s’enregistre, et se relit sur un appareil vierge', async ({
  page,
}) => {
  await mockExternalNetwork(page)
  await page.goto('/')

  await page.getByTestId('zone-pilat').click()
  await expect(page.getByTestId('zone-meta')).toContainText('3 itinéraires', {
    timeout: 15_000,
  })
  await afficherTousLesReseaux(page)
  await page.getByTestId('gpx-input').setInputFiles({
    name: 'gr7.gpx',
    mimeType: 'application/gpx+xml',
    buffer: Buffer.from(buildGpx(15), 'utf-8'),
  })
  await expect(page.getByTestId('global-pct')).toHaveText('55,3 %')

  await page.getByTestId('backup').locator('summary').click()
  const { fichier, contenu } = await telecharger(page)

  expect(fichier.suggestedFilename()).toMatch(
    /^sauvegarde-sentiers-\d{4}-\d{2}-\d{2}\.json\.gz$/,
  )
  // Un vrai gzip, qui contient un vrai JSON — vérifiable hors de
  // l'application, ce qui est tout l'intérêt du format.
  expect([...contenu.subarray(0, 2)]).toEqual([0x1f, 0x8b])
  const json = JSON.parse(gunzipSync(contenu).toString('utf-8')) as {
    tracks: { filename: string }[]
    settings: { toleranceMeters?: number }
  }
  expect(json.tracks).toHaveLength(1)
  expect(json.tracks[0]?.filename).toBe('gr7.gpx')
  expect(json.settings.toleranceMeters).toBeGreaterThan(0)

  // L'appareil neuf : plus rien en base.
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        const requete = indexedDB.deleteDatabase('sentiers')
        requete.onsuccess = () => {
          resolve()
        }
        requete.onerror = () => {
          resolve()
        }
        requete.onblocked = () => {
          resolve()
        }
      }),
  )
  await page.reload()
  await page.getByTestId('zone-pilat').click()
  await expect(page.getByTestId('zone-meta')).toContainText('3 itinéraires', {
    timeout: 15_000,
  })
  await afficherTousLesReseaux(page)
  await expect(page.getByTestId('tracks-empty')).toBeVisible()

  await page.getByTestId('backup').locator('summary').click()
  await page.getByTestId('backup-input').setInputFiles({
    name: fichier.suggestedFilename(),
    mimeType: 'application/gzip',
    buffer: contenu,
  })

  // La sortie est revenue — et le pourcentage avec elle.
  await expect(page.getByTestId('backup-message')).toContainText(
    '1 sortie ajoutée',
  )
  await expect(page.getByTestId('global-pct')).toHaveText('55,3 %', {
    timeout: 15_000,
  })
  await expect(page.getByTestId('tracks-list')).toContainText('gr7.gpx')

  // Elle survit au rechargement : elle est bien retournée en base, pas
  // seulement en mémoire.
  await page.reload()
  await expect(page.getByTestId('tracks-list')).toContainText('gr7.gpx', {
    timeout: 15_000,
  })
})

test('restaurer deux fois la même sauvegarde ne duplique rien', async ({
  page,
}) => {
  await mockExternalNetwork(page)
  await page.goto('/')

  await page.getByTestId('gpx-input').setInputFiles({
    name: 'gr7.gpx',
    mimeType: 'application/gpx+xml',
    buffer: Buffer.from(buildGpx(15), 'utf-8'),
  })
  await expect(page.getByTestId('tracks-list')).toContainText('gr7.gpx')

  await page.getByTestId('backup').locator('summary').click()
  // Ce que la restauration ne fait pas se dit avant qu'on la lance (#559,
  // tranché le 20/10 : les réglages ne sont jamais repris).
  await page.getByTestId('backup-reglages').scrollIntoViewIfNeeded()
  await expect.poll(() => estAlEcran(page, 'backup-reglages')).toBe(true)
  const { contenu } = await telecharger(page)

  // Restaurer sur un appareil qui a déjà la sortie : rien n'entre, et on le
  // dit — un silence se lirait comme un échec.
  await page.getByTestId('backup-input').setInputFiles({
    name: 'sauvegarde.json.gz',
    mimeType: 'application/gzip',
    buffer: contenu,
  })
  await expect(page.getByTestId('backup-message')).toContainText(
    /déjà présent|rien de nouveau/,
  )
  await expect(page.getByTestId('tracks-list').locator('> li')).toHaveCount(1)
})

test('un fichier qui n’est pas une sauvegarde est refusé, en le disant', async ({
  page,
}) => {
  await mockExternalNetwork(page)
  await page.goto('/')

  await page.getByTestId('backup').locator('summary').click()
  await page.getByTestId('backup-input').setInputFiles({
    name: 'photo.json',
    mimeType: 'application/json',
    buffer: Buffer.from('{"type":"FeatureCollection","features":[]}', 'utf-8'),
  })

  await expect(page.getByTestId('gpx-errors')).toContainText(
    /n’est pas une sauvegarde Sentiers/,
  )
  // Et rien n'a été touché au passage.
  await expect(page.getByTestId('tracks-empty')).toBeVisible()
})

/*
  Issue #567 : une sauvegarde modifiée à la main peut porter une date
  illisible — `core/backup.ts` ne revalide que les points. La liste
  affichait « gr7.gpx · Invalid Date · 2,3 km », et encore après
  rechargement. Le lecteur GPX écarte désormais une telle date à l'import :
  seule une sauvegarde peut encore l'amener jusqu'à la liste.
*/
test('une date illisible dans une sauvegarde s’affiche « date inconnue »', async ({
  page,
}) => {
  await mockExternalNetwork(page)
  await page.goto('/')

  await page.getByTestId('gpx-input').setInputFiles({
    name: 'gr7.gpx',
    mimeType: 'application/gpx+xml',
    buffer: Buffer.from(buildGpx(15), 'utf-8'),
  })
  await expect(page.getByTestId('tracks-list')).toContainText('gr7.gpx')
  await page.getByTestId('backup').locator('summary').click()
  const { contenu } = await telecharger(page)
  const json = JSON.parse(gunzipSync(contenu).toString('utf-8')) as {
    tracks: { date: unknown }[]
  }
  for (const trace of json.tracks) trace.date = 'pas une date'

  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        const requete = indexedDB.deleteDatabase('sentiers')
        requete.onsuccess = () => {
          resolve()
        }
        requete.onerror = () => {
          resolve()
        }
        requete.onblocked = () => {
          resolve()
        }
      }),
  )
  await page.reload()
  await page.getByTestId('backup').locator('summary').click()
  await page.getByTestId('backup-input').setInputFiles({
    name: 'sauvegarde.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(json), 'utf-8'),
  })
  await expect(page.getByTestId('backup-message')).toContainText(
    '1 sortie ajoutée',
  )

  const liste = page.getByTestId('tracks-list')
  await expect(liste.getByText('date inconnue')).toBeVisible()
  await expect(liste).not.toContainText('Invalid Date')
})

/*
  Issue #559, point 1 : quelqu'un qui n'a que des déclarations ne pouvait
  pas sauvegarder. Le bouton ne regardait que les traces et les
  itinéraires perso — « Rien à sauvegarder pour l'instant » —, alors que
  le README dit « les déclarations partent dans la sauvegarde ». C'est le
  profil le plus nombreux (#158) : quinze PR dans la tête, aucun fichier.
*/
test('une déclaration seule se sauvegarde', async ({ page }) => {
  await mockExternalNetwork(page)
  await page.goto('/')
  await page.getByTestId('zone-pilat').click()
  await expect(page.getByTestId('zone-meta')).toContainText('3 itinéraires', {
    timeout: 15_000,
  })
  await afficherTousLesReseaux(page)
  await page
    .getByTestId('itinerary-list')
    .getByRole('button', { name: /GR 7/ })
    .first()
    .click()
  await page.getByTestId('itinerary-card-detail-link').click()
  await page.getByTestId('declare-ouvrir').click()
  await page.getByTestId('declare-valider').click()
  await expect(page.getByTestId('declare-etat')).toBeVisible()

  await page.getByTestId('backup').locator('summary').click()
  await expect(page.getByTestId('backup-export')).toBeEnabled()
  const { contenu } = await telecharger(page)
  const json = JSON.parse(gunzipSync(contenu).toString('utf-8')) as {
    tracks: unknown[]
    parcoursDeclares: unknown[]
  }
  expect(json.tracks).toHaveLength(0)
  expect(json.parcoursDeclares).toHaveLength(1)
})

test('une sauvegarde qui échoue le dit, à l’écran', async ({ page }) => {
  await mockExternalNetwork(page)
  await page.addInitScript(() => {
    // La mémoire qui cède, ou une chaîne trop longue : l'export n'aboutit pas.
    Object.defineProperty(window, 'CompressionStream', {
      value: function () {
        throw new RangeError('Invalid string length')
      },
    })
  })
  await page.goto('/')
  await page.getByTestId('gpx-input').setInputFiles({
    name: 'sortie.gpx',
    mimeType: 'application/gpx+xml',
    buffer: Buffer.from(buildGpx(15), 'utf-8'),
  })
  await expect(page.getByTestId('tracks-list')).toContainText('sortie.gpx')
  await page.getByTestId('backup').locator('summary').click()
  await page.getByTestId('backup-export').click()

  const erreur = page.getByTestId('sauvegarde-erreur')
  await expect(erreur).toContainText('aucun fichier n’a été enregistré')
  await expect.poll(() => estAlEcran(page, 'sauvegarde-erreur')).toBe(true)
  await expect(page.getByTestId('backup-export')).toBeEnabled()
})

// Issue #1039 : la réponse à « Restaurer » se peignait sous la barre d'onglets
// (réussite), ou sur un autre onglet (échec).
test.describe('au téléphone, restaurer répond à l’écran', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true })

  async function ouvrirSauvegarde(page: import('@playwright/test').Page) {
    await mockExternalNetwork(page)
    await page.goto('/')
    await fermerLeGuide(page)
    await ouvrirOnglet(page, 'reglages')
    await page.getByTestId('backup').locator('summary').click()
  }

  test('la confirmation n’est pas sous les onglets', async ({ page }) => {
    await ouvrirSauvegarde(page)
    await page.getByTestId('backup-input').setInputFiles({
      name: 'sauvegarde.json',
      mimeType: 'application/json',
      buffer: Buffer.from(
        JSON.stringify({
          format: 'sentiers-sauvegarde',
          version: 1,
          exportedAt: '2026-12-01T10:00:00.000Z',
          settings: {},
          tracks: [],
          customItineraries: [],
          parcoursDeclares: [],
        }),
      ),
    })
    await expect.poll(() => estAlEcran(page, 'backup-message')).toBe(true)
  })

  test('un fichier abîmé se dit sous les boutons', async ({ page }) => {
    await ouvrirSauvegarde(page)
    await page.getByTestId('backup-input').setInputFiles({
      name: 'abime.json.gz',
      mimeType: 'application/gzip',
      buffer: Buffer.from('ceci n’est pas une sauvegarde'),
    })
    await expect.poll(() => estAlEcran(page, 'sauvegarde-erreur')).toBe(true)
  })
})

/**
 * #1004 — le téléphone neuf, sans passer par « Réglages » : on dépose sa
 * sauvegarde là où l'on ajoute ses sorties. À 360 × 640, le plus petit écran
 * servi.
 */
test.describe('sur un téléphone neuf', () => {
  test.use({ viewport: { width: 360, height: 640 }, hasTouch: true })

  const sauvegarde = (version: number) => ({
    name: 'sauvegarde-sentiers-2026-12-01.json',
    mimeType: 'application/json',
    buffer: Buffer.from(
      JSON.stringify({
        format: 'sentiers-sauvegarde',
        version,
        exportedAt: '2026-12-01T10:00:00.000Z',
        tracks: [
          {
            id: 'a',
            filename: 'ancienne.gpx',
            points: [
              [4.5, 45.4],
              [4.51, 45.41],
              [4.52, 45.42],
            ],
            date: null,
            importedAt: '2026-12-01T10:00:00.000Z',
          },
        ],
        customItineraries: [],
        parcoursDeclares: [],
        settings: {},
      }),
    ),
  })

  const deposer = async (page: Page, version: number) => {
    await mockExternalNetwork(page)
    await page.goto('/')
    await page.getByTestId('onboarding-fermer').click()
    await ouvrirOnglet(page, 'sorties')
    const choix = page.waitForEvent('filechooser')
    await page.getByTestId('gpx-browse').click()
    await (await choix).setFiles(sauvegarde(version))
  }

  test('sa sauvegarde rend les sorties, et le dit à l’écran', async ({ page }) => {
    await deposer(page, 1)
    await expect(page.getByTestId('tracks-list')).toContainText('ancienne.gpx')
    await expect(page.getByTestId('gpx-avis')).toContainText('1 sortie ajoutée')
    await expect.poll(() => estAlEcran(page, 'gpx-avis')).toBe(true)
  })

  test('un refus dit sa vraie raison', async ({ page }) => {
    await deposer(page, 999)
    await expect(page.getByTestId('gpx-errors')).toContainText('plus récente')
    await expect.poll(() => estAlEcran(page, 'gpx-errors')).toBe(true)
  })
})
