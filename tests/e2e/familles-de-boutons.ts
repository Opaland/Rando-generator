import type { Page } from '@playwright/test'

/**
 * Les dessins de bouton que l'écran a le droit de peindre — **la** liste.
 *
 * Il y en avait deux (§4ter) : celle-ci, tenue depuis #726 par les règles
 * d'écran sur une signature grossière (fond, style de bord, rayon), et une
 * seconde, née le 26/12 dans un test à part sur une signature fine, qui ne
 * regardait que le téléphone en démonstration. La décision de couleur de
 * #733 a dû être écrite dans les deux : c'est ce qui les a fait voir.
 *
 * Reste une liste, sur la signature fine, mesurée là où les règles d'écran
 * regardent déjà : douze états, quatre largeurs. Signature :
 * « fond | texte | bordure | rayon | taille | graisse ».
 *
 * Mesuré le 26/12 : **vingt et un dessins** dans le cadre (et un vingt-deuxième
 * sous le pli, voir `familles-de-boutons.spec.ts`), là où la signature grossière en
 * comptait dix. Les onze de plus ne sont pas nés ce jour-là, ils étaient
 * confondus : un même fond blanc à rayon 6 couvrait six dessins. Les noms
 * sont donnés au jugement ; les signatures, elles, sont mesurées.
 *
 * Cette liste ne doit que **décroître**. Les lignes « à résorber » sont
 * presque toutes le même bouton à une autre taille de texte — 15, 14,4, 14,
 * 13,6 et 12,48 px — parce que la taille vient du conteneur et non du socle
 * (#729, #730).
 *
 * Ce que cette liste ne garde pas, et c'est dit : une ligne **morte**. Chaque
 * état n'en voit qu'une partie, et aucun test ne les voit toutes ensemble.
 */
const AUCUN = 'rgba(0, 0, 0, 0)'
const ENCRE = 'rgb(30, 43, 35)'
const DOUCE = 'rgb(90, 107, 93)'
const PAPIER = 'rgb(250, 247, 242)'
const BLANC = 'rgb(255, 255, 255)'
const FILET = 'rgb(231, 233, 228)'

export const FAMILLES_DE_BOUTONS: Readonly<Record<string, string>> = {
  // Le socle (`src/index.css`).
  // À l'encre depuis #733 : le rouge est rendu au balisage GR.
  [`${ENCRE} | ${PAPIER} | 1px solid ${ENCRE} | 6px | 14.4px | 600`]: 'action principale',
  [`${BLANC} | ${ENCRE} | 1px solid ${ENCRE} | 6px | 14.4px | 600`]: 'action secondaire',
  [`${AUCUN} | ${ENCRE} | 0px none ${ENCRE} | 6px | 14.4px | 600`]: 'lien d’action',
  [`${AUCUN} | ${PAPIER} | 1px solid rgba(250, 247, 242, 0.6) | 6px | 14.4px | 600`]:
    'action sur panneau sombre',
  // Le seul lien qui détruit garde un ton à lui (#733). Sous le pli.
  ['rgba(0, 0, 0, 0) | rgb(142, 12, 34) | 0px none rgb(142, 12, 34) | 6px | 14.4px | 600']:
    'lien de suppression',
  // Ce qui n'est pas un bouton du socle, et a sa raison.
  [`${AUCUN} | ${DOUCE} | 0px none ${DOUCE} | 0px | 15px | 400`]: 'onglet',
  [`${AUCUN} | ${ENCRE} | 0px none ${ENCRE} | 0px | 15px | 400`]: 'onglet actif',
  [`${PAPIER} | ${ENCRE} | 0px none ${ENCRE} | 14px | 14px | 600`]: 'poignée de la feuille',
  [`${PAPIER} | ${ENCRE} | 1px solid ${FILET} | 22px | 14.4px | 600`]: 'commande posée sur la carte',
  [`${BLANC} | ${ENCRE} | 1px solid ${DOUCE} | 6px | 15px | 400`]: 'tuile de zone',
  [`${ENCRE} | ${PAPIER} | 1px solid ${ENCRE} | 6px | 15px | 600`]: 'tuile de zone choisie',
  [`${BLANC} | ${ENCRE} | 1px solid ${FILET} | 6px | 15px | 400`]: 'ligne de liste',
  [`${BLANC} | ${ENCRE} | 1px solid ${ENCRE} | 6px | 15px | 400`]: 'ligne de liste choisie',
  [`${AUCUN} | ${DOUCE} | 0px none ${DOUCE} | 6px | 21.6px | 400`]: 'fermer (croix)',
  // Un état, pas un dessin de plus : le pointeur y est resté après un clic.
  [`${FILET} | ${ENCRE} | 1px solid ${ENCRE} | 6px | 14.4px | 600`]: 'action secondaire survolée',
  // À résorber (#729) : variantes d'une des familles ci-dessus.
  [`${PAPIER} | ${DOUCE} | 0px none ${DOUCE} | 6px | 21.6px | 400`]: 'replier le panneau (croix sur fond)',
  [`${BLANC} | ${ENCRE} | 1px solid ${ENCRE} | 6px | 14px | 600`]: 'action secondaire à 14 px (relief)',
  [`${BLANC} | ${ENCRE} | 1px solid ${ENCRE} | 6px | 13.6px | 600`]: 'action secondaire à 13,6 px (relief)',
  [`${BLANC} | ${ENCRE} | 1px solid ${FILET} | 6px | 14px | 400`]: 'rouvrir le guide, à 14 px',
  [`${BLANC} | ${ENCRE} | 1px solid ${FILET} | 6px | 12.48px | 400`]: 'rouvrir le guide, à 12,48 px',
  [`${AUCUN} | ${DOUCE} | 1px solid ${FILET} | 4px | 14px | 400`]: 'objectif, à 14 px',
  [`${AUCUN} | ${DOUCE} | 1px solid ${FILET} | 4px | 13.6px | 400`]: 'objectif, à 13,6 px',
}

/**
 * Les boutons tolérés **par leur nom**, hors des familles, et pourquoi.
 * Le style natif du navigateur (bord `outset`) n'est une famille de
 * personne : chaque bouton qui le porterait serait nommé ici jusqu'à son
 * correctif. Vide depuis #727.
 */
export const EXCEPTIONS_DE_BOUTONS: Readonly<Record<string, string>> = {}

/**
 * Les boutons et leur signature.
 *
 * Par défaut, ceux qui sont **peints** dans le cadre (mesure de la
 * question 4). Avec `sousLePli`, tous ceux de la page : au téléphone, la
 * plupart des boutons d'un onglet sont sous le pli, et la mesure du cadre ne
 * les voit pas — une injection sur `.btn-secondary` y passait au vert dans
 * l'état « fiche ouverte » (vu le 26/12).
 */
export async function boutonsPeints(
  page: Page,
  sousLePli = false,
): Promise<{ quoi: string; cle: string }[]> {
  return page.evaluate((tous: boolean) => {
    const trouves: { quoi: string; cle: string }[] = []
    const selecteur = 'button, [role="button"], input[type="submit"], input[type="button"]'
    for (const el of document.querySelectorAll<HTMLElement>(selecteur)) {
      // Les commandes de MapLibre ne sont pas les nôtres (A2, #749).
      if (el.closest('.maplibregl-ctrl')) continue
      // Un bouton désactivé se peint à part, et c'est voulu (boutons.spec.ts).
      if ((el as HTMLButtonElement).disabled) continue
      const r = el.getBoundingClientRect()
      if (r.width === 0 || r.height === 0) continue
      if (!tous) {
        const x = r.left + r.width / 2
        const y = r.top + r.height / 2
        if (x < 0 || y < 0 || x > innerWidth || y > innerHeight) continue
        const dessus = document.elementFromPoint(x, y)
        if (!dessus || !(el === dessus || el.contains(dessus))) continue
      }
      const st = getComputedStyle(el)
      trouves.push({
        quoi: el.getAttribute('data-testid') ?? `${el.tagName.toLowerCase()}.${el.className.slice(0, 30)}`,
        cle: [
          st.backgroundColor,
          st.color,
          `${st.borderTopWidth} ${st.borderTopStyle} ${st.borderTopColor}`,
          st.borderTopLeftRadius,
          st.fontSize,
          st.fontWeight,
        ].join(' | '),
      })
    }
    return trouves
  }, sousLePli)
}
