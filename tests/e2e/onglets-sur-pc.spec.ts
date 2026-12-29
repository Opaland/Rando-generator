import { test, expect } from '@playwright/test'
import { estAlEcran, mockExternalNetwork } from './helpers.ts'

/**
 * La barre d'onglets sur grand écran (demande de Cédric, 23/08).
 *
 * « pour le menu en bas met le tout le temps même sur PC ». L'issue #171
 * avait posé le contraire — la barre n'existait qu'en dessous de 800 px,
 * au motif que le panneau colonne suffisait au-dessus. C'est ce point-là
 * qui est renversé, et lui seul.
 *
 * Filtrer les sections sur grand écran aussi a été essayé le même jour :
 * une soixantaine de tests de bout en bout perdaient l'accès aux panneaux,
 * ce qui n'est pas un accident de tests mais la mesure de ce qu'on cachait —
 * les trois quarts d'un écran qui a la place de tout montrer. Sur PC,
 * l'onglet est donc un **repère** : il amène à sa première section.
 */
const ORDINATEUR = { width: 1280, height: 800 }

test.use({ viewport: ORDINATEUR })

test('la barre est là, et elle ne cache rien', async ({ page }) => {
  await mockExternalNetwork(page)
  await page.goto('/')

  await expect(page.getByTestId('barre-onglets')).toBeVisible()

  // L'onglet actif au départ est « Carte ». Si la barre filtrait, « Réglages »
  // et « Mes sorties » seraient absents du document — ils sont là.
  await expect(page.getByTestId('settings')).toHaveCount(1)
  await expect(page.getByTestId('gpx-dropzone')).toHaveCount(1)
  await expect(page.getByTestId('zone-section')).toHaveCount(1)
})

test('cliquer un onglet amène à sa section', async ({ page }) => {
  await mockExternalNetwork(page)
  await page.goto('/')
  await expect(page.getByTestId('zone-section')).toBeVisible()

  // Avant : les réglages sont dans le document, mais tout en bas d'une
  // colonne qui défile — donc pas sous les yeux. C'est cette mesure-là qui
  // rend le test capable d'échouer : `toBeVisible` aurait dit oui des deux
  // côtés du clic (CLAUDE.md §1bis).
  expect(await estAlEcran(page, 'settings')).toBe(false)

  await page.getByTestId('onglet-reglages').click()

  await expect
    .poll(async () => estAlEcran(page, 'settings'), { timeout: 5_000 })
    .toBe(true)
})

test('revenir sur « Carte » ramène en haut de la colonne', async ({ page }) => {
  await mockExternalNetwork(page)
  await page.goto('/')

  await page.getByTestId('onglet-reglages').click()
  await expect
    .poll(async () => estAlEcran(page, 'settings'), { timeout: 5_000 })
    .toBe(true)

  await page.getByTestId('onglet-carte').click()
  await expect
    .poll(async () => estAlEcran(page, 'zone-section'), { timeout: 5_000 })
    .toBe(true)
})

/**
 * Quand la barre était fixée en bas, sans réserve en bas de colonne, le pied
 * de page finissait derrière elle. Ce qui s'y trouve n'est pas décoratif — le lien
 * « Pourquoi Sentiers ? » et la mention des sources, exigée par l'ODbL et la
 * Licence Ouverte.
 *
 * Mesuré par ce qui est **peint**, pas par un rectangle : un élément
 * recouvert par la barre garde un rectangle parfaitement valide, et
 * `toBeVisible` le déclare visible (CLAUDE.md §1bis, constat U4).
 */
test('le pied de la colonne ne passe pas sous la barre', async ({ page }) => {
  await mockExternalNetwork(page)
  await page.goto('/')

  await page.getByTestId('pied-panneau').scrollIntoViewIfNeeded()

  await expect
    .poll(async () => estAlEcran(page, 'pied-panneau'), { timeout: 5_000 })
    .toBe(true)
})

/**
 * Les onglets sont **au-dessus du panneau qu'ils commandent** (#736).
 *
 * Ils étaient étirés en bas d'écran sur 1 280 px : « Réglages » tombait à
 * 730 px du panneau qu'il fait défiler, sous la carte. La demande du 23/08
 * tient toujours — la barre est là, sur PC aussi ; c'est sa place qui change.
 */
for (const largeur of [820, 1024, 1280, 1600]) {
  test(`à ${String(largeur)} px, la barre coiffe le panneau`, async ({ page }) => {
    await page.setViewportSize({ width: largeur, height: 800 })
    await mockExternalNetwork(page)
    await page.goto('/')
    await expect(page.getByTestId('barre-onglets')).toBeVisible()

    const boite = async (id: string) => {
      const b = await page.getByTestId(id).boundingBox()
      if (!b) throw new Error(`${id} sans boîte`)
      return b
    }
    await expect
      .poll(async () => {
        const barre = await boite('barre-onglets')
        const panneau = await boite('sidebar')
        return {
          memeLargeur: Math.abs(barre.width - panneau.width) <= 1 && Math.abs(barre.x - panneau.x) <= 1,
          posee: Math.abs(barre.y + barre.height - panneau.y) <= 1,
        }
      })
      .toEqual({ memeLargeur: true, posee: true })
  })
}

/**
 * L'invariant, plutôt que la liste des surfaces qu'il protège.
 *
 * Le premier jet posait la barre **par-dessus** la carte : le rappel du guide
 * devenait inatteignable, puis `RouteDrawer`, la fiche et « Ma position »,
 * tous ancrés au bas de la carte. Quatre rustines, et rien pour la cinquième
 * (CLAUDE.md §4). Ce qui est gardé : **sur grand écran, la barre ne recouvre
 * pas la carte**, et la carte descend jusqu'au bas de l'écran.
 *
 * Sur téléphone c'est l'inverse, et c'est délibéré : la barre recouvre la
 * carte (audit mobile, constat M1) parce que la hauteur y est rare.
 * `maquette-onglets.spec.ts` garde ce cas-là.
 */
test('la barre ne recouvre pas la carte, qui descend jusqu’en bas', async ({ page }) => {
  await mockExternalNetwork(page)
  await page.goto('/')

  const barre = await page.getByTestId('barre-onglets').boundingBox()
  const carte = await page.locator('main').boundingBox()
  expect(barre).not.toBeNull()
  expect(carte).not.toBeNull()
  if (!barre || !carte) return

  expect(barre.x + barre.width).toBeLessThanOrEqual(carte.x + 0.5)
  expect(carte.y + carte.height).toBeGreaterThanOrEqual(ORDINATEUR.height - 0.5)
})

test('panneau replié, les onglets partent avec lui et reviennent avec lui', async ({ page }) => {
  await mockExternalNetwork(page)
  await page.goto('/')
  await page.getByTestId('panneau-replier').click()
  await expect(page.getByTestId('barre-onglets')).toHaveCount(0)
  await page.getByTestId('panneau-rendre').click()
  await expect(page.getByTestId('barre-onglets')).toBeVisible()
})
