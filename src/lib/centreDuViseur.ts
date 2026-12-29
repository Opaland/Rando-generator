import { margeBassePanneau, margeHautePanneau, type Rect } from './mapPadding.ts'

/**
 * La place qu'il faut autour du viseur pour qu'on le voie entier, en pixels :
 * la moitié de ses 44 px, et 2 de jeu. Présentation seulement (§2) : l'étape
 * se pose sous le viseur, où qu'il soit.
 */
const RAYON_DU_VISEUR = 24

/** Un point de la carte, en pixels depuis son coin haut gauche. */
export interface PointDeCarte {
  x: number
  y: number
}

interface Zone {
  left: number
  top: number
  right: number
  bottom: number
}

const milieu = (z: Zone): PointDeCarte => ({
  x: (z.left + z.right) / 2,
  y: (z.top + z.bottom) / 2,
})

const petitCote = (z: Zone): number => Math.min(z.right - z.left, z.bottom - z.top)

/**
 * Où viser quand on trace au clavier (#758) : au milieu de la carte, ou au
 * milieu de ce qui en reste visible quand le panneau de tracé le couvre.
 *
 * Le panneau barre le bas au téléphone et tient un coin au bureau, où il
 * atteint quand même le milieu d'une carte étroite (1 024 px). On garde alors
 * la plus dégagée des deux places qu'il laisse : au-dessus, ou à sa gauche.
 */
export function centreDuViseur(
  cadre: Rect,
  {
    panneau,
    feuille,
    legende,
  }: { panneau?: Rect | undefined; feuille?: Rect | undefined; legende?: Rect | undefined },
): PointDeCarte {
  const surLaCarte = ({ x, y }: PointDeCarte) => ({ x: x - cadre.left, y: y - cadre.top })
  const carte: Zone = cadre
  const libre: Zone = {
    left: cadre.left,
    right: cadre.right,
    top: cadre.top + margeHautePanneau(cadre, legende),
    bottom: cadre.bottom - margeBassePanneau(cadre, feuille),
  }
  const places: Zone[] = panneau
    ? [
        { ...libre, bottom: Math.min(libre.bottom, panneau.top) },
        { ...libre, right: Math.min(libre.right, panneau.left) },
      ]
    : [libre]

  const centre = milieu(carte)
  const tientDans = (z: Zone) =>
    centre.x - z.left >= RAYON_DU_VISEUR &&
    z.right - centre.x >= RAYON_DU_VISEUR &&
    centre.y - z.top >= RAYON_DU_VISEUR &&
    z.bottom - centre.y >= RAYON_DU_VISEUR
  if (places.some(tientDans)) return surLaCarte(centre)

  const place = places.reduce((a, b) => (petitCote(b) > petitCote(a) ? b : a))
  // Tout est couvert (feuille pleine) : rien à viser, autant rester au milieu.
  return surLaCarte(petitCote(place) > 0 ? milieu(place) : centre)
}

/**
 * Cette touche pose-t-elle une étape ? Entrée ou Espace, seules : maintenue,
 * elle en poserait une pile au même endroit ; avec Ctrl, Alt ou ⌘, elle est
 * au navigateur.
 */
export function touchePoseUneEtape(e: KeyboardEvent): boolean {
  if (e.key !== 'Enter' && e.key !== ' ') return false
  return !e.repeat && !e.defaultPrevented && !e.ctrlKey && !e.altKey && !e.metaKey
}
