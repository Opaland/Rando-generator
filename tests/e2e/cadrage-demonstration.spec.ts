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
 * Ce qui est demandé ici n'est pas un zoom : c'est que les boucles touchent
 * les deux bords du cadrage, celui du haut de la carte et celui de la
 * feuille **une fois posée**. Le bord est celui de `useMapCamera.ts`
 * (`BORD_DE_CADRAGE`) ; la tolérance, de quelques pixels, couvre l'arrondi
 * de la projection et n'a pas d'autre sens.
 */
const BORD = 48
const TOLERANCE = 8
/** L'emprise des cinq boucles de `mockBoucles` : plus haute que large. */
const BOUCLES = { ouest: 4.8, est: 4.829, sud: 45.72, nord: 45.8 }

test.describe('téléphone (390 × 664, au doigt)', () => {
  test.use({ viewport: { width: 390, height: 664 }, hasTouch: true, isMobile: true })

  test('la démonstration cadre ses boucles sur la carte libre, feuille posée et crédit replié', async ({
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
        const milieu = (b.ouest + b.est) / 2
        return {
          // Écarts aux deux bords du cadrage, en pixels d'écran.
          auNord: Math.round(map.project([milieu, b.nord]).y),
          auSud: Math.round(
            feuille.getBoundingClientRect().top - (carte.top + map.project([milieu, b.sud]).y),
          ),
        }
      }, BOUCLES)

    // Convergence, pas photo : le cadrage est animé et la feuille aussi (§1bis).
    await expect
      .poll(
        async () => {
          const m = await mesure()
          if (typeof m === 'string') return m
          return (
            Math.abs(m.auNord - BORD) <= TOLERANCE && Math.abs(m.auSud - BORD) <= TOLERANCE
              ? 'cadré'
              : `nord à ${String(m.auNord)} px du haut, sud à ${String(m.auSud)} px de la feuille`
          )
        },
        { timeout: 15_000 },
      )
      .toBe('cadré')
  })
})
