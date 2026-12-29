import { test, expect } from '@playwright/test'
import { mockBoucles, mockExternalNetwork, waitForMapReady } from './helpers.ts'

/**
 * « Voir un exemple », au téléphone : les boucles occupaient 3,7 % de la
 * carte (parcours d'Inès du 26/12, 390 × 664 — la hauteur qu'un iPhone 13
 * laisse à la page dans Safari).
 *
 * Mesuré à l'instant du cadrage : la feuille vient de passer à mi-hauteur,
 * le crédit de la carte est encore déplié au-dessus d'elle, et le cadrage
 * réserve tout ce qu'il recouvre — 393 px sur une carte de 604. Trente-cinq
 * millisecondes plus tard, la règle de #556 replie le crédit, qui recouvrait
 * « Ma position ». La place réservée pour lui reste vide, et rien ne
 * recadre : la carte s'arrête au zoom 7,3, de Roanne à La Tour-du-Pin.
 *
 * C'est la famille du §6ter — une mesure unique d'un état qui met un temps
 * non nul à s'établir —, côté application cette fois.
 *
 * Ce qui est demandé ici n'est pas un zoom : c'est que la boucle montrée
 * remplisse le cadrage, au milieu de ce que la feuille **une fois posée**
 * laisse libre, et des commandes de droite (#1077). Le bord est celui de `useMapCamera.ts`
 * (`BORD_DE_CADRAGE`) ; la tolérance, de quelques pixels, couvre l'arrondi
 * de la projection et n'a pas d'autre sens.
 */
const BORD = 48
const TOLERANCE = 8
/**
 * La boucle de la sortie inachevée, troisième de `mockBoucles` : une ligne
 * plate. Au téléphone c'est elle qu'on cadre, et non les 55 (#914) — elle
 * touche donc les bords gauche et droit, au milieu de la carte libre.
 *
 * Libre, c'est sous la légende et l'air qu'on lui laisse (#1033), et
 * au-dessus du bord que garde la feuille.
 */
const JEU_SOUS_LA_LEGENDE = 12
const BOUCLE = { ouest: 4.8, est: 4.829, lat: 45.76 }

test.describe('téléphone (390 × 664, au doigt)', () => {
  test.use({ viewport: { width: 390, height: 664 }, hasTouch: true, isMobile: true })

  test('la démonstration cadre une boucle sur la carte libre, feuille posée et crédit replié', async ({
    page,
  }) => {
    await mockExternalNetwork(page)
    await mockBoucles(page)
    await page.goto('/')
    await waitForMapReady(page)
    await page.getByTestId('voir-un-exemple').click()
    await expect(page.getByTestId('demo-banner')).toBeVisible({ timeout: 10_000 })

    const mesure = () =>
      page.evaluate((b) => {
        const map = (
          window as unknown as {
            __sentiersMap?: {
              isMoving: () => boolean
              project: (p: [number, number]) => { x: number; y: number }
              getContainer: () => HTMLElement
            }
          }
        ).__sentiersMap
        const feuille = document.querySelector('[data-testid="sidebar"]')
        const legende = document.querySelector('[data-testid="map-legend"]')
        if (!map || !feuille || !legende || map.isMoving()) return 'en vol'
        if (feuille.getAnimations().length > 0) return 'feuille en mouvement'
        const carte = map.getContainer().getBoundingClientRect()
        const gauche = map.project([b.ouest, b.lat])
        const droite = map.project([b.est, b.lat])
        const haut = legende.getBoundingClientRect().bottom - carte.top + b.jeu
        const bas = feuille.getBoundingClientRect().top - carte.top - b.bord
        const commandes = [
          ...document.querySelectorAll(
            '.maplibregl-ctrl-top-right, [data-testid="demarrer-rapide"], [data-testid="locate-toggle"]',
          ),
        ].map((e) => e.getBoundingClientRect().left)
        return {
          // Écarts aux bords du cadrage et à son milieu, en pixels d'écran.
          aGauche: Math.round(gauche.x),
          avantLesCommandes: Math.round(Math.min(...commandes) - carte.left - droite.x),
          auMilieu: Math.round(gauche.y - (haut + bas) / 2),
        }
      }, { ...BOUCLE, jeu: JEU_SOUS_LA_LEGENDE, bord: BORD })

    // Convergence, pas photo : le cadrage est animé et la feuille aussi (§1bis).
    await expect
      .poll(
        async () => {
          const m = await mesure()
          if (typeof m === 'string') return m
          return Math.abs(m.aGauche - BORD) <= TOLERANCE &&
            Math.abs(m.avantLesCommandes - JEU_SOUS_LA_LEGENDE) <= TOLERANCE &&
            Math.abs(m.auMilieu) <= TOLERANCE
            ? 'cadré'
            : JSON.stringify(m)
        },
        { timeout: 15_000 },
      )
      .toBe('cadré')
  })
})

/**
 * #1033 — la boucle ci-dessus est plate, au milieu de la carte : elle ne
 * pouvait pas voir que la légende cachait le haut d'une vraie. Celle-ci est
 * un rectangle, plus haut que large une fois projeté.
 */
const RECTANGLE = { ouest: 4.8, est: 4.81, sud: 45.7, nord: 45.72 }

for (const ecran of [
  { width: 390, height: 844 },
  { width: 390, height: 664 },
  { width: 320, height: 568 },
]) {
  test.describe(`légende, à ${String(ecran.width)} × ${String(ecran.height)}`, () => {
    test.use({ viewport: ecran, hasTouch: true, isMobile: true })

    test('la légende ne cache pas le haut de la boucle montrée', async ({ page }) => {
      await mockExternalNetwork(page)
      const { ouest, est, sud, nord } = RECTANGLE
      const features = [1, 2, 3].map((gid) => ({
        type: 'Feature',
        properties: { gid, nom: `Boucle ${String(gid)}`, commune_depart: 'Lyon' },
        geometry: {
          type: 'MultiLineString',
          coordinates: [
            [
              [ouest, sud],
              [est, sud],
              [est, nord],
              [ouest, nord],
              [ouest, sud],
            ].map(([lon = 0, lat = 0]) => [lon + (gid - 3) * 0.1, lat]),
          ],
        },
      }))
      await page.route('**/data/boucles-metropole-lyon.json', (route) =>
        route.fulfill({ json: { type: 'FeatureCollection', features } }),
      )
      await page.goto('/')
      await waitForMapReady(page)
      await page.getByTestId('voir-un-exemple').click()
      await expect(page.getByTestId('demo-banner')).toBeVisible({ timeout: 10_000 })

      const mesure = () =>
        page.evaluate((b) => {
          const map = (
            window as unknown as {
              __sentiersMap?: {
                isMoving: () => boolean
                project: (p: [number, number]) => { x: number; y: number }
                getContainer: () => HTMLElement
              }
            }
          ).__sentiersMap
          const feuille = document.querySelector('[data-testid="sidebar"]')
          const legende = document.querySelector('[data-testid="map-legend"]')
          if (!map || !feuille || !legende || map.isMoving()) return 'en vol'
          if (feuille.getAnimations().length > 0) return 'feuille en mouvement'
          const carte = map.getContainer().getBoundingClientRect()
          const haut = carte.top + map.project([b.ouest, b.nord]).y
          const bas = carte.top + map.project([b.ouest, b.sud]).y
          if (haut < legende.getBoundingClientRect().bottom) return 'sous la légende'
          if (bas > feuille.getBoundingClientRect().top) return 'sous la feuille'
          const zoom = document.querySelector('.maplibregl-ctrl-zoom-in')
          const est = carte.left + map.project([b.est, b.nord]).x
          if (zoom && est > zoom.getBoundingClientRect().left) return 'sous le zoom'
          // Une boucle ramenée à une miette passerait sinon entre les deux.
          return bas - haut >= 60 ? 'visible' : `${String(Math.round(bas - haut))} px de haut`
        }, RECTANGLE)
      // Le cadrage est animé et la feuille aussi : convergence, pas photo.
      await expect.poll(mesure, { timeout: 15_000 }).toBe('visible')

      // La légende gagne une ligne après coup, comme quand le réseau du
      // Département arrive : le cadrage la suit, tant qu'on n'a rien touché.
      await page.getByTestId('map-legend').evaluate((e: HTMLElement) => {
        e.append(Object.assign(document.createElement('div'), { textContent: 'Une ligne de plus' }))
      })
      await expect.poll(mesure, { timeout: 5_000 }).toBe('visible')

      // « + » garde au milieu ce qui vient d'être cadré.
      const milieu = () =>
        page.evaluate((b) => {
          const map = (
            window as unknown as {
              __sentiersMap: {
                isMoving: () => boolean
                getZoom: () => number
                project: (p: [number, number]) => { x: number; y: number }
              }
            }
          ).__sentiersMap
          const y = (map.project([b.ouest, b.nord]).y + map.project([b.ouest, b.sud]).y) / 2
          const x = (map.project([b.ouest, b.sud]).x + map.project([b.est, b.sud]).x) / 2
          return map.isMoving() ? null : { x, y, zoom: map.getZoom() }
        }, RECTANGLE)
      await expect.poll(milieu).not.toBeNull()
      const avant = await milieu()
      await page.locator('.maplibregl-ctrl-zoom-in').click()
      await expect
        .poll(async () => (await milieu())?.zoom ?? 0)
        .toBeGreaterThan((avant?.zoom ?? Infinity) + 0.9)
      const apres = await milieu()
      expect(Math.abs((apres?.y ?? Infinity) - (avant?.y ?? 0))).toBeLessThan(5)
      expect(Math.abs((apres?.x ?? Infinity) - (avant?.x ?? 0))).toBeLessThan(5)
    })
  })
}
