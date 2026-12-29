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
 * Cette liste ne doit que **décroître**. Le 29/12, l'échelle à cinq tailles
 * (#1097) a ramené 14,4 et 15 px à 16 : la tuile de zone choisie et l'action
 * principale sont devenues un seul dessin.
 *
 * Ce que cette liste ne garde pas, et c'est dit : une ligne **morte**. Chaque
 * état n'en voit qu'une partie, et aucun test ne les voit toutes ensemble.
 */
const AUCUN = 'rgba(0, 0, 0, 0)'
const ENCRE = 'rgb(30, 43, 35)'
const DOUCE = 'rgb(74, 90, 78)'
const PAPIER = 'rgb(250, 247, 242)'
const BLANC = 'rgb(255, 255, 255)'
const FILET = 'rgb(231, 233, 228)'

export const FAMILLES_DE_BOUTONS: Readonly<Record<string, string>> = {
  // Le socle (`src/index.css`).
  // À l'encre depuis #733 : le rouge est rendu au balisage GR.
  [`${ENCRE} | ${PAPIER} | 1px solid ${ENCRE} | 8px | 16px | 600`]: 'action principale, tuile de zone choisie',
  [`${BLANC} | ${ENCRE} | 1px solid ${ENCRE} | 8px | 16px | 600`]: 'action secondaire',
  [`${AUCUN} | ${ENCRE} | 0px none ${ENCRE} | 8px | 16px | 600`]: 'lien d’action',
  [`${AUCUN} | ${PAPIER} | 1px solid rgba(250, 247, 242, 0.6) | 8px | 16px | 600`]:
    'action sur panneau sombre',
  // Le seul lien qui détruit garde un ton à lui (#733). Sous le pli.
  ['rgba(0, 0, 0, 0) | rgb(142, 12, 34) | 0px none rgb(142, 12, 34) | 8px | 16px | 600']:
    'lien de suppression',
  // Ce qui n'est pas un bouton du socle, et a sa raison.
  [`${AUCUN} | ${DOUCE} | 0px none ${DOUCE} | 0px | 16px | 400`]: 'onglet',
  [`${AUCUN} | ${ENCRE} | 0px none ${ENCRE} | 0px | 16px | 400`]: 'onglet actif',
  [`${PAPIER} | ${ENCRE} | 0px none ${ENCRE} | 16px | 14px | 600`]: 'poignée de la feuille',
  [`${PAPIER} | ${ENCRE} | 1px solid ${FILET} | 999px | 16px | 600`]: 'commande posée sur la carte',
  [`${BLANC} | ${ENCRE} | 1px solid ${DOUCE} | 8px | 16px | 400`]: 'tuile de zone',
  [`${BLANC} | ${ENCRE} | 1px solid ${FILET} | 8px | 16px | 400`]: 'ligne de liste',
  [`${BLANC} | ${ENCRE} | 1px solid ${ENCRE} | 8px | 16px | 400`]: 'ligne de liste choisie',
  [`${AUCUN} | ${DOUCE} | 0px none ${DOUCE} | 8px | 24px | 400`]: 'fermer (croix)',
  // Des états, pas des dessins de plus : le pointeur y est resté après un clic.
  ['color(srgb 0.272941 0.312627 0.283373) | rgb(250, 247, 242) | 1px solid color(srgb 0.272941 0.312627 0.283373) | 8px | 16px | 600']:
    'action principale survolée',
  [`${FILET} | ${ENCRE} | 1px solid ${ENCRE} | 8px | 16px | 600`]: 'action secondaire survolée',
  // La croix, avec un fond : collante, elle passe par-dessus ce qui défile (#570).
  [`${PAPIER} | ${DOUCE} | 0px none ${DOUCE} | 8px | 24px | 400`]: 'replier le panneau (croix sur fond)',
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
