import type { Network } from '../core/types.ts'
import { NETWORK_COLOR_VARS } from './networkDisplay.ts'

/**
 * La balise de chaque réseau, en rectangles (#1095).
 *
 * Trois sont peintes sur les arbres : blanc et rouge pour un GR, jaune et
 * rouge pour un GR de Pays, jaune pour un PR. Les quatre autres familles
 * n'ont pas de marque : leur dessin est **choisi** (§2), pour se distinguer
 * des trois premières par la forme et non par la seule teinte, sans
 * ressembler à un balisage qu'on chercherait en vain sur le terrain.
 *
 * Un dessin par rectangles suffit aux sept, et se compare dans un test :
 * `tests/unit/balisesDeReseau.test.ts` refuse deux balises qui auraient la
 * même forme en noir et blanc.
 */
export const LARGEUR_BALISE = 22
export const HAUTEUR_BALISE = 14

export interface Aplat {
  x: number
  y: number
  l: number
  h: number
  /** Le jeton CSS qui le peint. */
  jeton: string
}

const aplat = (x: number, y: number, l: number, h: number, jeton: string): Aplat => ({ x, y, l, h, jeton })

const ROUGE = NETWORK_COLOR_VARS.GR
const JAUNE = NETWORK_COLOR_VARS.PR

/** Ce qui se peint par-dessus le blanc de la balise. */
export const BALISES: Record<Network, Aplat[]> = {
  GR: [aplat(0, 7, 22, 7, ROUGE)],
  GRP: [aplat(0, 0, 22, 7, JAUNE), aplat(0, 7, 22, 7, ROUGE)],
  PR: [aplat(0, 0, 22, 14, JAUNE)],
  // Deux barres debout.
  INTERNATIONAL: [
    aplat(0, 0, 8, 14, NETWORK_COLOR_VARS.INTERNATIONAL),
    aplat(14, 0, 8, 14, NETWORK_COLOR_VARS.INTERNATIONAL),
  ],
  // Un anneau : une boucle.
  LOCAL: [
    aplat(0, 0, 22, 4, NETWORK_COLOR_VARS.LOCAL),
    aplat(0, 10, 22, 4, NETWORK_COLOR_VARS.LOCAL),
    aplat(0, 4, 4, 6, NETWORK_COLOR_VARS.LOCAL),
    aplat(18, 4, 4, 6, NETWORK_COLOR_VARS.LOCAL),
  ],
  // Un trait : un tracé dessiné, que personne n'a balisé.
  PERSO: [aplat(3, 5.5, 16, 3, NETWORK_COLOR_VARS.PERSO)],
  // Un pointillé : on ne sait pas.
  INCONNU: [
    aplat(3, 4.5, 4, 5, NETWORK_COLOR_VARS.INCONNU),
    aplat(9, 4.5, 4, 5, NETWORK_COLOR_VARS.INCONNU),
    aplat(15, 4.5, 4, 5, NETWORK_COLOR_VARS.INCONNU),
  ],
}
