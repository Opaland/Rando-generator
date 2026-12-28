import { test, expect } from '@playwright/test'
import {
  appelsOverpassStabilisesA,
  afficherTousLesReseaux,
  cocher,
  mockExternalNetwork,
  buildGpx,
} from './helpers.ts'

/**
 * Scénario nominal complet, Overpass mocké (fixture enregistrée) :
 * charger une zone → importer un GPX → vérifier les % → changer la
 * tolérance → vérifier le recalcul → recharger → vérifier la persistance.
 *
 * Chiffres attendus (fixture pilat.json, STEP = 100 m) :
 * - GR 7 : 3 ways de ~781 m → 24 échantillons
 * - Sentier des Crêtes (PR) : way partagé (8) + way de ~1112 m (12) → 20
 * - GRP Tour du Pilat : 8 — le GPX ne le couvre pas
 * - global (ways dédupliqués) : 44 échantillons
 * Le GPX est décalé de 15 m au nord du GR 7 : à TOL = 50 m, le GR 7 est
 * fait en entier, 2 342 m sur 4 234 m de chemins → 55,3 % (chaque chemin
 * pèse sa longueur, #971) ; à TOL = 25 m → 0 %.
 *
 * L'unique échantillon du way 300 autrefois crédité ne l'est plus : un
 * passage isolé ne prouve pas qu'on a parcouru le tronçon (règle de
 * continuité, cf. src/core/matching.ts).
 */
test('charge une zone, importe un GPX, recalcule et persiste', async ({
  page,
}) => {
  const overpass = await mockExternalNetwork(page)
  await page.goto('/')

  // 1. Charger la zone PNR du Pilat (Overpass mocké).
  await page.getByTestId('zone-pilat').click()
  await expect(page.getByTestId('zone-meta')).toContainText('3 itinéraires', {
    timeout: 15_000,
  })
  await afficherTousLesReseaux(page)
  await appelsOverpassStabilisesA(overpass, 1)

  // Sans trace : 0 %.
  await expect(page.getByTestId('global-pct')).toHaveText('0 %')

  // 2. Importer un GPX décalé de 30 m au nord du GR 7.
  await page.getByTestId('gpx-input').setInputFiles({
    name: 'sortie-pilat.gpx',
    mimeType: 'application/gpx+xml',
    buffer: Buffer.from(buildGpx(15), 'utf-8'),
  })
  await expect(page.getByTestId('tracks-list')).toContainText(
    'sortie-pilat.gpx',
  )

  // 3. Les % correspondent à la fixture.
  await expect(page.getByTestId('global-pct')).toHaveText('55,3 %')
  await page
    .getByTestId('itinerary-list')
    .getByRole('button', { name: /GR 7/ })
    .click()
  await expect(page.getByTestId('itinerary-card-pct')).toHaveText('100 %')

  // Le top 5 place le GR 7 en tête.
  await expect(page.getByTestId('top5')).toContainText('GR 7')

  // 4. Resserrer la tolérance à 25 m → recalcul → plus rien ne matche.
  // Le chemin normal depuis l'issue #174 : un cran nommé, pas un curseur.
  await cocher(page.getByTestId('tolerance-precis'))
  await expect(page.getByTestId('tolerance-detail')).toContainText('25 m')
  await expect(page.getByTestId('global-pct')).toHaveText('0 %')
  await expect(page.getByTestId('itinerary-card-pct')).toHaveText('0 %')

  /*
    5. Recharger : plus aucun appel Overpass autorisé, tout vient d'IndexedDB.

    Le comptage qui concluait ce test était **décoratif** (#336) : le
    compteur appartient au gestionnaire qu'on vient de retirer par
    `unroute`, il ne peut donc plus bouger quoi que fasse l'application. Un
    `toBe(1)` qui ne peut pas échouer est ce que le §1 appelle un test qui ne
    prouve rien.

    Ce qui garde vraiment ce test, c'est l'`abort()` — un appel réseau ferait
    échouer les assertions d'écran qui suivent. On compte donc les appels
    **refusés**, un compteur qui, lui, est vivant.
  */
  await page.unroute('**/api/interpreter')
  let refuses = 0
  await page.route('**/api/interpreter', (route) => {
    refuses += 1
    void route.abort()
  })
  await page.reload()

  await expect(page.getByTestId('zone-meta')).toContainText('3 itinéraires')
  await afficherTousLesReseaux(page)
  await expect(page.getByTestId('tracks-list')).toContainText(
    'sortie-pilat.gpx',
  )
  await expect(page.getByTestId('tolerance-detail')).toContainText('25 m')
  await expect(page.getByTestId('global-pct')).toHaveText('0 %')
  expect(
    refuses,
    `${String(refuses)} appel(s) Overpass ont été tentés au rechargement : la zone n'est pas venue du cache`,
  ).toBe(0)
})

test('affiche un message clair pour un GPX corrompu', async ({ page }) => {
  await mockExternalNetwork(page)
  await page.goto('/')

  await page.getByTestId('gpx-input').setInputFiles({
    name: 'corrompu.gpx',
    mimeType: 'application/gpx+xml',
    buffer: Buffer.from('<gpx><trk><trkseg><trkpt lat="45', 'utf-8'),
  })
  await expect(page.getByTestId('gpx-errors')).toContainText('corrompu.gpx')
  await expect(page.getByTestId('gpx-errors')).toContainText('XML valide')
})

test('la page À propos affiche licences, marques et privacy', async ({
  page,
}) => {
  await mockExternalNetwork(page)
  await page.goto('/')

  await page.getByTestId('about-open').click()
  const dialog = page.getByTestId('about-dialog')
  await expect(dialog).toBeVisible()
  await expect(dialog).toContainText('OpenStreetMap')
  await expect(dialog).toContainText('ODbL')
  await expect(dialog).toContainText('Etalab')
  await expect(dialog).toContainText('marques de la FFRandonnée')
  await expect(dialog).toContainText('votre navigateur')
})

test('message honnête si Overpass est injoignable', async ({ page }) => {
  await page.route('**/api/interpreter', (route) => route.abort())
  await page.route('https://data.geopf.fr/**', (route) => route.abort())
  await page.route('https://tile.openstreetmap.org/**', (route) =>
    route.abort(),
  )
  await page.goto('/')

  await page.getByTestId('zone-pilat').click()
  await expect(page.getByTestId('zone-error')).toContainText(
    /serveurs|réessayez/i,
    { timeout: 15_000 },
  )
})

test('le premier écran explique son vocabulaire au lieu de le supposer acquis', async ({
  page,
}) => {
  await mockExternalNetwork(page)
  await page.goto('/')

  // « ref » est le nom du champ dans OpenStreetMap ; personne ne dit ça.
  const zone = page.getByTestId('zone-section')
  await expect(zone).toContainText('numéro d’itinéraire')
  await expect(zone).not.toContainText('ref d’itinéraire')

  // Et les trois familles sont expliquées quelque part, une fois.
  await page.getByTestId('about-open').click()
  const about = page.getByTestId('about-dialog')
  await expect(about).toContainText('Grande Randonnée')
  await expect(about).toContainText('Promenade et Randonnée')
  // Sans remplacer les sigles : ce sont les mots peints sur les arbres.
  await expect(about).toContainText('blanc et rouge')
})
