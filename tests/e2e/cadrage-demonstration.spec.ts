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
 * laisse libre. Le bord est celui de `useMapCamera.ts`
 * (`BORD_DE_CADRAGE`) ; la tolérance, de quelques pixels, couvre l'arrondi
 * de la projection et n'a pas d'autre sens.
 */
const BORD = 48
const TOLERANCE = 8
/**
 * La boucle de la sortie inachevée, troisième de `mockBoucles` : une ligne
 * plate. Au téléphone c'est elle qu'on cadre, et non les 55 (#914) — elle
 * touche donc les bords gauche et droit, au milieu de la carte libre.
 */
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
        if (!map || !feuille || map.isMoving()) return 'en vol'
        if (feuille.getAnimations().length > 0) return 'feuille en mouvement'
        const carte = map.getContainer().getBoundingClientRect()
        const gauche = map.project([b.ouest, b.lat])
        const droite = map.project([b.est, b.lat])
        const libre = feuille.getBoundingClientRect().top - carte.top
        return {
          // Écarts aux bords du cadrage et à son milieu, en pixels d'écran.
          aGauche: Math.round(gauche.x),
          aDroite: Math.round(carte.width - droite.x),
          auMilieu: Math.round(gauche.y - libre / 2),
        }
      }, BOUCLE)

    // Convergence, pas photo : le cadrage est animé et la feuille aussi (§1bis).
    await expect
      .poll(
        async () => {
          const m = await mesure()
          if (typeof m === 'string') return m
          return Math.abs(m.aGauche - BORD) <= TOLERANCE &&
            Math.abs(m.aDroite - BORD) <= TOLERANCE &&
            Math.abs(m.auMilieu) <= TOLERANCE
            ? 'cadré'
            : JSON.stringify(m)
        },
        { timeout: 15_000 },
      )
      .toBe('cadré')
  })
})
