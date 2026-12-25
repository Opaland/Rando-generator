import { faitsDeGr } from '../../src/core/faitsDeGr.ts'
import { itineraryCoords } from '../../src/core/mapdata.ts'
import { buildRelationQuery, fetchOverpass, parseOverpassResponse } from '../../src/core/overpass.ts'
import { buildPoiQuery, MAX_POIS, parsePoiResponse } from '../../src/core/poi.ts'
import { CONSIGNE_GR } from '../../src/core/redactionClaude.ts'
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
 */
export interface FonctionDeTexte {
  nom: string
  version: number
  consigne: string
  candidats: () => Promise<Candidat[]>
}

/**
 * Les GR racontés (#796, liste de six choisie par Cédric le 26/12 : GR 5,
 * 10, 20, 34, 65, 70). Un GR est souvent **plusieurs relations** OSM (dix
 * pour le GR 70), et la fiche en montre une : on liste des relations. Une
 * seule pour commencer, le temps de mesurer le coût et de lire le texte.
 */
export const GR_RACONTES: readonly number[] = [
  12484370, // GR 20 principale
]

/**
 * Une panne d'Overpass rend une liste vide : le passage garde alors les
 * textes déjà publiés, et n'appelle pas Claude (`claude-nuit.mjs`).
 */
async function candidatsDesGr(): Promise<Candidat[]> {
  try {
    const candidats: Candidat[] = []
    for (const id of GR_RACONTES) {
      const reponse = await fetchOverpass(buildRelationQuery(id))
      const [itineraire] = parseOverpassResponse(reponse, new Date().toISOString())
      if (!itineraire) continue
      const points = await fetchOverpass(buildPoiQuery(itineraryCoords(itineraire)))
      const complets = (points as { elements: unknown[] }).elements.length < MAX_POIS
      const faits = faitsDeGr(itineraire, parsePoiResponse(points), complets)
      if (faits) candidats.push({ cle: String(id), faits, sources: ['© les contributeurs d’OpenStreetMap (ODbL)'] })
    }
    return candidats
  } catch (e) {
    console.warn(`Overpass : ${e instanceof Error ? e.message : String(e)}`)
    return []
  }
}

export const REGISTRE: readonly FonctionDeTexte[] = [
  { nom: 'gr-etapes', version: 1, consigne: CONSIGNE_GR, candidats: candidatsDesGr },
]
