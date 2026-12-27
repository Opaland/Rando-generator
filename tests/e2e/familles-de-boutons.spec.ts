import { test, expect } from '@playwright/test'
import { mockBoucles, mockExternalNetwork, surChaqueOnglet, waitForMapReady } from './helpers.ts'

/**
 * Le socle déclare trois boutons (`.btn-primary`, `.btn-secondary`,
 * `.btn-link`) ; l'écran en peignait quinze dessins différents, onze aujourd'hui. Trois audits
 * l'ont compté (02/12 dans le CSS, 26/12 sur le peint) et aucun test ne le
 * gardait : une feuille de composant pouvait redessiner un contour « à un
 * rayon près » sans que rien ne rougisse. C'est ce qu'avaient fait
 * « Quitter la démonstration », la sauvegarde et les filtres.
 *
 * Ce test est un **budget** : la liste des dessins de bouton admis, chacun
 * nommé par son rôle. Un dessin qui n'y figure pas fait échouer — on ne
 * peut plus en ajouter un sans décider de son nom.
 *
 * Deux limites, dites plutôt que cachées :
 *  - la liste répète des valeurs du CSS. C'est voulu : elle garde le
 *    **nombre** de familles, et un changement de jeton se reporte ici en le
 *    sachant ;
 *  - onze familles ne sont pas un but. Les trois lignes cliquables et les
 *    deux pièces à forme propre sont là parce qu'elles sont peintes, pas
 *    parce qu'elles ont été voulues une à une : en retirer une est un
 *    progrès, en ajouter une demande une raison.
 *
 * Mesuré au téléphone, en clair, en démonstration, sur les quatre onglets,
 * hors carte (MapLibre a sa feuille) et hors barre d'onglets (une
 * navigation, pas une action).
 */
const ENCRE = 'rgb(30, 43, 35)'
const ENCRE_DOUCE = 'rgb(90, 107, 93)'
const BRIQUE = 'rgb(142, 12, 34)'
const BLANC = 'rgb(255, 255, 255)'
const PAPIER = 'rgb(250, 247, 242)'
const FILET = 'rgb(231, 233, 228)'
const AUCUN = 'rgba(0, 0, 0, 0)'

/** fond | texte | bordure | rayon | taille | graisse */
const FAMILLES: Record<string, string> = {
  // Les trois boutons du socle, et leur état désactivé.
  // À l'encre depuis #733 : le rouge est rendu au balisage GR.
  'action principale': `${ENCRE} | ${PAPIER} | 1px solid ${ENCRE} | 6px | 14.4px | 600`,
  'action secondaire': `${BLANC} | ${ENCRE} | 1px solid ${ENCRE} | 6px | 14.4px | 600`,
  'lien d’action': `${AUCUN} | ${ENCRE} | 0px none ${ENCRE} | 6px | 14.4px | 600`,
  // Le seul lien qui détruit garde un ton à lui (#733).
  'lien de suppression': `${AUCUN} | ${BRIQUE} | 0px none ${BRIQUE} | 6px | 14.4px | 600`,
  'action désactivée': `${FILET} | ${ENCRE_DOUCE} | 1px solid ${FILET} | 6px | 14.4px | 600`,
  // Des lignes cliquables : une carte d'itinéraire ou de zone n'est pas un
  // bouton d'action, elle en a seulement la balise.
  'ligne d’itinéraire': `${BLANC} | ${ENCRE} | 1px solid ${FILET} | 6px | 15px | 400`,
  'tuile de zone': `${BLANC} | ${ENCRE} | 1px solid ${ENCRE_DOUCE} | 6px | 15px | 400`,
  'ligne de trace': `${AUCUN} | ${ENCRE} | 0px none ${ENCRE} | 0px | 15px | 400`,
  // Des pièces d'interface qui ont leur forme propre.
  'poignée de la feuille': `${PAPIER} | ${ENCRE} | 0px none ${ENCRE} | 14px | 14px | 600`,
  'commande posée sur la carte': `${PAPIER} | ${ENCRE} | 1px solid ${FILET} | 22px | 14.4px | 600`,
  // Le secondaire à l'envers, sur un panneau sombre (en-tête, bilan).
  'action sur panneau sombre': `${AUCUN} | ${PAPIER} | 1px solid rgba(250, 247, 242, 0.6) | 6px | 14.4px | 600`,
}

test.describe('téléphone (390 × 664, au doigt)', () => {
  test.use({ viewport: { width: 390, height: 664 }, hasTouch: true, isMobile: true })

  test('aucun bouton n’est dessiné hors des familles déclarées', async ({ page }) => {
    await mockExternalNetwork(page)
    await mockBoucles(page)
    await page.goto('/')
    await waitForMapReady(page)
    await page.getByTestId('voir-un-exemple').click()
    await expect(page.getByTestId('demo-banner')).toBeVisible({ timeout: 10_000 })

    const admises = new Set(Object.values(FAMILLES))
    const vues = new Set<string>()
    const inconnues: string[] = []
    await surChaqueOnglet(page, async (cle) => {
      const boutons = await page.evaluate(() =>
        [...document.querySelectorAll<HTMLElement>('button')]
          .filter((e) => !e.closest('.maplibregl-map'))
          .filter((e) => !e.closest('[data-testid="barre-onglets"]'))
          .filter((e) => e.getClientRects().length > 0)
          .map((e) => {
            const s = getComputedStyle(e)
            return {
              nom: e.getAttribute('data-testid') ?? e.innerText.trim().slice(0, 30),
              dessin: [
                s.backgroundColor,
                s.color,
                `${s.borderTopWidth} ${s.borderTopStyle} ${s.borderTopColor}`,
                s.borderTopLeftRadius,
                s.fontSize,
                s.fontWeight,
              ].join(' | '),
            }
          }),
      )
      for (const bouton of boutons) {
        vues.add(bouton.dessin)
        if (!admises.has(bouton.dessin)) inconnues.push(`${cle} : ${bouton.nom} → ${bouton.dessin}`)
      }
    })

    expect(inconnues).toEqual([])
    // Une famille déclarée que plus rien ne peint est une ligne morte de
    // cette liste : la retirer, c'est constater le progrès (§4bis).
    const mortes = Object.entries(FAMILLES)
      .filter(([, dessin]) => !vues.has(dessin))
      .map(([nom]) => nom)
    expect(mortes).toEqual([])
  })
})
