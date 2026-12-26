import { test, expect } from '@playwright/test'
import { mockBoucles, mockExternalNetwork, surChaqueOnglet, waitForMapReady } from './helpers.ts'

/**
 * Le socle déclare trois boutons (`.btn-primary`, `.btn-secondary`,
 * `.btn-link`) ; l'écran en peignait quinze dessins différents. Trois audits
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
 *  - les familles marquées « à résorber » sont une dette connue de l'audit
 *    design du 26/12, pas un état voulu. En retirer une est un progrès ; en
 *    ajouter une demande une raison.
 *
 * Mesuré au téléphone, en clair, en démonstration, sur les quatre onglets,
 * hors carte (MapLibre a sa feuille) et hors barre d'onglets (une
 * navigation, pas une action).
 */
const ENCRE = 'rgb(30, 43, 35)'
const ENCRE_DOUCE = 'rgb(90, 107, 93)'
const ROUGE = 'rgb(200, 16, 46)'
const BLANC = 'rgb(255, 255, 255)'
const PAPIER = 'rgb(250, 247, 242)'
const FILET = 'rgb(231, 233, 228)'
const AUCUN = 'rgba(0, 0, 0, 0)'

/** fond | texte | bordure | rayon | taille | graisse */
const FAMILLES: Record<string, string> = {
  // Les trois boutons du socle, et leur état désactivé.
  'action principale': `${ROUGE} | ${BLANC} | 1px solid ${ROUGE} | 6px | 14.4px | 600`,
  'action secondaire': `${BLANC} | ${ENCRE} | 1px solid ${ENCRE} | 6px | 14.4px | 600`,
  'lien d’action': `${AUCUN} | ${ROUGE} | 0px none ${ROUGE} | 6px | 14.4px | 600`,
  'action désactivée': `${FILET} | ${ENCRE_DOUCE} | 1px solid ${FILET} | 6px | 14.4px | 600`,
  // Des lignes cliquables : une carte d'itinéraire ou de zone n'est pas un
  // bouton d'action, elle en a seulement la balise.
  'ligne d’itinéraire': `${BLANC} | ${ENCRE} | 1px solid ${FILET} | 6px | 15px | 400`,
  'tuile de zone': `${BLANC} | ${ENCRE} | 1px solid ${ENCRE_DOUCE} | 6px | 15px | 400`,
  'ligne de trace': `${AUCUN} | ${ENCRE} | 0px none ${ENCRE} | 0px | 15px | 400`,
  // Des pièces d'interface qui ont leur forme propre.
  'poignée de la feuille': `${PAPIER} | ${ENCRE} | 0px none ${ENCRE} | 14px | 14px | 600`,
  'commande posée sur la carte': `${PAPIER} | ${ENCRE} | 1px solid ${FILET} | 22px | 14.4px | 600`,
  // À résorber (audit design du 26/12) : deux contours sur fond sombre qui
  // ne s'accordent pas entre eux, et une suppression hors socle.
  'contour sur l’en-tête, à résorber': `${AUCUN} | ${PAPIER} | 1px solid rgba(250, 247, 242, 0.4) | 6px | 14px | 400`,
  'contour sur le bilan, à résorber': `${AUCUN} | ${BLANC} | 1px solid rgba(255, 255, 255, 0.6) | 4px | 14px | 400`,
  'suppression, à résorber': `${AUCUN} | ${ROUGE} | 0px none ${ROUGE} | 0px | 14px | 400`,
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
