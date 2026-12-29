import { test, expect } from '@playwright/test'
import {
  estAlEcran,
  fermerLeGuide,
  hasMap,
  mockExternalNetwork,
  mockTilesOk,
} from './helpers.ts'

/**
 * Le réseau balisé du Département en Isère (PDIPR, #87).
 *
 * Ce que ce fichier garde, sur l'application construite : le jeu embarqué
 * arrive jusqu'à la carte pour l'Isère, la légende le nomme **parce qu'il
 * est peint**, et il disparaît quand on part pour une zone qu'il ne couvre
 * pas — sans quoi l'Isère resterait dessinée sous la Loire.
 *
 * Le nombre de tronçons se lit sur un témoin plutôt qu'au pixel : sans
 * WebGL, un fond ne se lit pas autrement (même raison que
 * `__sentiersTrailStats`).
 */
test.use({ viewport: { width: 1280, height: 800 } })

const tronconsPeints = (page: import('@playwright/test').Page) =>
  page.evaluate(
    () =>
      (window as { __sentiersReseauDeFond?: number }).__sentiersReseauDeFond ??
      null,
  )

test('l’Isère montre son réseau balisé, la Loire non', async ({ page }) => {
  await mockExternalNetwork(page)
  await mockTilesOk(page)
  await page.goto('/')
  test.skip(!(await hasMap(page)), 'WebGL indisponible dans ce navigateur headless')
  await fermerLeGuide(page)

  await page.getByTestId('zone-isere').click()
  await expect(page.getByTestId('zone-meta')).toContainText('itinéraire', {
    timeout: 15_000,
  })
  // Le jeu embarqué de l'Isère porte 15 313 tronçons le 18/10 : « des
  // milliers » suffit à dire qu'il est arrivé entier, sans épingler un
  // chiffre qui changera à la prochaine extraction.
  await expect.poll(() => tronconsPeints(page), { timeout: 15_000 }).toBeGreaterThan(
    10_000,
  )
  await expect
    .poll(() => estAlEcran(page, 'legende-reseau-de-fond'), { timeout: 5_000 })
    .toBe(true)

  await page.getByTestId('zone-loire').click()
  await expect.poll(() => tronconsPeints(page), { timeout: 15_000 }).toBe(0)
  await expect(page.getByTestId('legende-reseau-de-fond')).toHaveCount(0)
})

/*
  #700, mesuré le 23/11 : le réseau du Département ne partait qu'après la
  réponse d'Overpass — 127 s plus tard sur un miroir lent —, alors que le
  fichier est embarqué avec le site. Décision de Cédric (02/12) : le peindre
  sans attendre Overpass. Overpass est ici retenu sans réponse : le réseau de
  l'Isère doit arriver quand même, et la légende le nommer.
*/
test('l’Isère montre son réseau balisé sans attendre Overpass', async ({ page }) => {
  await mockExternalNetwork(page)
  await mockTilesOk(page)
  // Enregistrée après celle de `mockExternalNetwork` : la plus récente gagne.
  // Sans `fulfill` ni `abort`, la requête reste pendante.
  await page.route('**/api/interpreter', () => undefined)
  await page.goto('/')
  test.skip(!(await hasMap(page)), 'WebGL indisponible dans ce navigateur headless')
  await fermerLeGuide(page)

  await page.getByTestId('zone-isere').click()
  await expect.poll(() => tronconsPeints(page), { timeout: 15_000 }).toBeGreaterThan(10_000)
  await expect
    .poll(() => estAlEcran(page, 'legende-reseau-de-fond'), { timeout: 5_000 })
    .toBe(true)
})

/*
  Second volet de la même décision (Cédric, 02/12) : si la zone choisie ne
  s'affiche pas — Overpass en échec, aucune copie —, réseau, légende et
  crédit reviennent à la zone affichée. Sans cela, la relecture adverse a
  mesuré l'Isère peinte et créditée sous une carte restée ailleurs.

  Ce test ne peut pas passer par une absence précoce : on attend le message
  d'échec, puis on laisse au fichier de l'Isère le temps d'arriver (il en met
  moins d'une seconde en local). Sans l'abandon, il serait peint à ce
  moment-là — vérifié en retirant l'appel (§1).
*/
test('Overpass en échec : le réseau de la zone choisie ne reste pas peint', async ({ page }) => {
  await mockExternalNetwork(page)
  await mockTilesOk(page)
  await page.route('**/api/interpreter', (route) => route.abort('connectionrefused'))
  await page.goto('/')
  test.skip(!(await hasMap(page)), 'WebGL indisponible dans ce navigateur headless')
  await fermerLeGuide(page)

  await page.getByTestId('zone-isere').click()
  await expect(page.getByTestId('zone-error')).toBeVisible({ timeout: 15_000 })
  await page.waitForTimeout(2_000)
  expect(await tronconsPeints(page)).toBe(0)
  await expect(page.getByTestId('legende-reseau-de-fond')).toHaveCount(0)
  expect(await creditDeLaCarte(page)).not.toContain('Isère')
})

/*
  #668, le 11/11 : le crédit d'un Département suit son réseau. Écrits en dur
  dans l'attribution de la carte, les quatre PDIPR faisaient recouvrir
  « Ma position » par le crédit déplié au téléphone en gros texte
  (`credit-peint.spec.ts`). On lit le texte du crédit lui-même, à 1 280 px
  où il est déplié, et le rang de la couche : la source est recréée pour
  changer son crédit, et la couche doit revenir **sous** les tracés.
*/
const creditDeLaCarte = (page: import('@playwright/test').Page) =>
  page.evaluate(
    () => document.querySelector('.maplibregl-ctrl-attrib-inner')?.textContent ?? '',
  )
const rangDuReseau = (page: import('@playwright/test').Page) =>
  page.evaluate(() => {
    const map = (window as { __sentiersMap?: { getStyle(): { layers: { id: string }[] } } })
      .__sentiersMap
    return map?.getStyle().layers.findIndex((c) => c.id === 'pdipr-reseau') ?? -1
  })

test('le crédit nomme le Département de la zone peinte, et lui seul', async ({ page }) => {
  await mockExternalNetwork(page)
  await mockTilesOk(page)
  await page.goto('/')
  test.skip(!(await hasMap(page)), 'WebGL indisponible dans ce navigateur headless')
  await fermerLeGuide(page)

  await page.getByTestId('zone-isere').click()
  await expect.poll(() => tronconsPeints(page), { timeout: 15_000 }).toBeGreaterThan(10_000)
  await expect.poll(() => creditDeLaCarte(page), { timeout: 5_000 }).toContain(
    "Département de l’Isère",
  )
  // Les deux apostrophes : la courbe de l'interface, la droite d'un fichier.
  expect(await creditDeLaCarte(page)).not.toMatch(/Département de l[’']Ain/)
  // Juste au-dessus du fond de carte, comme `style.ts` le pose.
  expect(await rangDuReseau(page)).toBe(1)

  await page.getByTestId('zone-loire').click()
  await expect.poll(() => tronconsPeints(page), { timeout: 15_000 }).toBe(0)
  await expect.poll(() => creditDeLaCarte(page), { timeout: 5_000 }).not.toContain(
    'Département',
  )
  expect(await rangDuReseau(page)).toBe(1)
})

/*
  L'Ain, le 21/10 (#574) : 483 boucles nommées du Département, montrées en
  fond comme l'Isère et pas comptées — le dédoublonnage avec OpenStreetMap
  attend la décision de Cédric. Le jeu embarqué porte 531 lignes : « des
  centaines » suffit à dire qu'il est arrivé entier.
*/
/*
  Le repli IGN → OSM avec un PDIPR chargé (relecture adverse du 11/11) :
  `setStyle` recrée la source `pdipr` **sans** crédit, et c'est l'effet
  rejoué sur `styleEpoch` qui doit la reposer avec le sien — réseau, crédit
  et rang. Avant #668, le repli ne touchait que les données.
*/
test('le repli sur le fond OSM garde le réseau, son crédit et son rang', async ({ page }) => {
  await mockExternalNetwork(page)
  await mockTilesOk(page)
  await page.goto('/')
  test.skip(!(await hasMap(page)), 'WebGL indisponible dans ce navigateur headless')
  await fermerLeGuide(page)

  await page.getByTestId('zone-isere').click()
  await expect.poll(() => tronconsPeints(page), { timeout: 15_000 }).toBeGreaterThan(10_000)
  await expect.poll(() => creditDeLaCarte(page), { timeout: 5_000 }).toContain(
    "Département de l’Isère",
  )

  await page.unroute('https://data.geopf.fr/**')
  await page.route('https://data.geopf.fr/**', (route) => route.abort())
  const fondOsm = () =>
    page.evaluate(() => {
      const map = (
        window as unknown as {
          __sentiersMap?: {
            getStyle(): { sources: Record<string, { tiles?: string[] }> }
            zoomTo(z: number): void
            getZoom(): number
          }
        }
      ).__sentiersMap
      if (!map) return false
      if (map.getStyle().sources['basemap'].tiles?.[0]?.includes('openstreetmap')) return true
      map.zoomTo(map.getZoom() + 0.7)
      return false
    })
  await expect.poll(fondOsm, { timeout: 20_000 }).toBe(true)

  await expect.poll(() => creditDeLaCarte(page), { timeout: 10_000 }).toContain(
    "Département de l’Isère",
  )
  expect(await creditDeLaCarte(page)).toContain('OpenStreetMap')
  expect(await tronconsPeints(page)).toBeGreaterThan(10_000)
  expect(await rangDuReseau(page)).toBe(1)
})

test('l’Ain montre son réseau balisé, et la légende le nomme', async ({ page }) => {
  await mockExternalNetwork(page)
  await mockTilesOk(page)
  await page.goto('/')
  test.skip(!(await hasMap(page)), 'WebGL indisponible dans ce navigateur headless')
  await fermerLeGuide(page)

  await page.getByTestId('zone-ain').click()
  await expect.poll(() => tronconsPeints(page), { timeout: 15_000 }).toBeGreaterThan(400)
  await expect
    .poll(() => estAlEcran(page, 'legende-reseau-de-fond'), { timeout: 5_000 })
    .toBe(true)
})

// Issue #857 : « balisé » est faux pour les jeux de chemins inscrits.
test('la légende ne dit pas que le réseau du Département est balisé', async ({ page }) => {
  await mockExternalNetwork(page)
  await page.goto('/')
  await page.getByTestId('zone-isere').click()
  await expect(page.getByTestId('legende-reseau-de-fond')).toHaveText('réseau du Département, compté à part', {
    timeout: 15_000,
  })
})
