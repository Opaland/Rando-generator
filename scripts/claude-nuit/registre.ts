import type { Candidat } from '../../src/core/textesDeNuit.ts'

/**
 * Le registre des textes écrits la nuit (#794), comme `declare` dans
 * Netatmo : un texte ne s'écrit que par une fonction déclarée ici.
 *
 * - `nom` : le fichier publié, `data/textes-claude/<nom>.json` ;
 * - `version` : à monter quand la consigne change — chaque texte est
 *   alors réécrit, dans la limite du budget du jour ;
 * - `consigne` : le système de l'appel, qui reprend les règles des nombres
 *   de `src/core/redactionClaude.ts` ;
 * - `candidats` : les objets et leurs faits **publics** (OSM, PDIPR),
 *   jamais rien d'un utilisateur ; chaque candidat porte ses sources.
 *
 * Vide au départ : la première fonction est celle des GR en étapes (#796).
 */
export interface FonctionDeTexte {
  nom: string
  version: number
  consigne: string
  candidats: () => Promise<Candidat[]>
}

export const REGISTRE: readonly FonctionDeTexte[] = []
