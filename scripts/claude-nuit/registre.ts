import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { relireLExtrait } from '../../src/core/extraitDeZone.ts'
import { candidatDeGr } from '../../src/core/faitsDeGr.ts'
import { candidatsDItineraires } from '../../src/core/faitsDItineraire.ts'
import { candidatDeZone } from '../../src/core/faitsDeZone.ts'
import { itineraryCoords } from '../../src/core/mapdata.ts'
import { buildRelationQuery, fetchOverpass, parseOverpassResponse, ZONES } from '../../src/core/overpass.ts'
import { buildPoiQuery } from '../../src/core/poi.ts'
import { CONSIGNE_GR, CONSIGNE_ITINERAIRE, CONSIGNE_ZONE } from '../../src/core/redactionClaude.ts'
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
  /** Les clés couvertes : leurs textes survivent à une nuit sans candidat. */
  cles?: readonly string[]
}

/**
 * Les GR racontés (#796, liste de six choisie par Cédric le 26/12 : GR 5,
 * 10, 20, 34, 65, 70). Un GR est souvent **plusieurs relations** OSM (dix
 * pour le GR 70), et la fiche en montre une : on liste des relations. Le
 * GR 20 d'abord (0,025 $ mesurés le 26/12), puis le GR 70 : de ses dix
 * relations, les trois qui sont assez longues pour avoir des étapes (mesuré
 * le 26/12 ; les autres font de 7 à 24 km).
 */
export const GR_RACONTES: readonly number[] = [
  12484370, // GR 20 principale
  7500197, // GR 70, partie 2
  7500492, // GR 70, partie 3
  7500734, // GR 70, partie 5
]

/*
  Un agent nommé, sans adresse ni contact : overpass-api.de répond 406 à
  l'agent par défaut de Node (mesuré le 12/11, `scripts/sources-reelles.mjs`).
*/
const demander: typeof fetch = (url, init) => {
  const headers = new Headers(init?.headers)
  headers.set('User-Agent', 'Sentiers (textes de la nuit)')
  return fetch(url, { ...init, headers })
}

/**
 * Une panne d'Overpass rend une liste vide : le passage garde alors les
 * textes déjà publiés, et n'appelle pas Claude (`claude-nuit.mjs`).
 */
async function candidatsDesGr(): Promise<Candidat[]> {
  const candidats: Candidat[] = []
  for (const id of GR_RACONTES) {
    // Les serveurs publics limitent les requêtes rapprochées : on attend après
    // chaque relation, réussie ou non. 5 s, au jugé (§2) : rien ne change au
    // calcul, seulement la durée du passage.
    if (id !== GR_RACONTES[0]) await new Promise((r) => setTimeout(r, 5_000))
    try {
      const relation = await fetchOverpass(buildRelationQuery(id), { fetchFn: demander })
      const [itineraire] = parseOverpassResponse(relation, new Date().toISOString())
      if (!itineraire) {
        // Son texte reste publié (`cles`) : à retirer de la liste si elle a
        // disparu d'OpenStreetMap.
        console.warn(`::warning::GR ${String(id)} introuvable dans la réponse d’Overpass.`)
        continue
      }
      const points = await fetchOverpass(buildPoiQuery(itineraryCoords(itineraire)), {
        fetchFn: demander,
      })
      const { candidat, raison } = candidatDeGr(relation, points, new Date().toISOString())
      if (candidat) candidats.push(candidat)
      else console.warn(`::warning::GR ${String(id)} non écrit : ${raison}.`)
    } catch (e) {
      console.warn(`::warning::Overpass, GR ${String(id)} : ${e instanceof Error ? e.message : String(e)}`)
    }
  }
  return candidats
}

/**
 * Les zones présentées (#797, décision de Cédric du 29/12) : toutes celles qui
 * ont un extrait publié avec le site, sans nouvelle requête Overpass. Le flux
 * pose les extraits dans `EXTRAITS_DE_ZONE` ; une zone sans extrait garde le
 * texte qu'elle a (`cles`).
 */
export function candidatsDesZones(dossier = process.env.EXTRAITS_DE_ZONE): Promise<Candidat[]> {
  if (!dossier) {
    console.warn('::warning::EXTRAITS_DE_ZONE absent : aucune zone à présenter.')
    return Promise.resolve([])
  }
  const candidats: Candidat[] = []
  for (const { id } of ZONES) {
    const chemin = join(dossier, `${id}.json`)
    const zone = existsSync(chemin) ? relireLExtrait(readFileSync(chemin, 'utf8'), id) : null
    if (zone) candidats.push(candidatDeZone(id, zone.itineraries))
  }
  return Promise.resolve(candidats)
}

/**
 * Les GR et GR de Pays présentés sur leur fiche (#795), lus dans les mêmes
 * extraits, une zone à la fois : environ 650, écrits sur plusieurs nuits. Sans
 * extrait, la liste est vide et le passage garde les textes publiés.
 */
export function candidatsDesItineraires(dossier = process.env.EXTRAITS_DE_ZONE): Promise<Candidat[]> {
  if (!dossier) {
    console.warn('::warning::EXTRAITS_DE_ZONE absent : aucun itinéraire à présenter.')
    return Promise.resolve([])
  }
  function* zones() {
    for (const { id } of ZONES) {
      const chemin = join(dossier as string, `${id}.json`)
      const zone = existsSync(chemin) ? relireLExtrait(readFileSync(chemin, 'utf8'), id) : null
      if (zone) yield zone.itineraries
    }
  }
  return Promise.resolve(candidatsDItineraires(zones()))
}

export const REGISTRE: readonly FonctionDeTexte[] = [
  {
    nom: 'gr-etapes',
    version: 1,
    consigne: CONSIGNE_GR,
    candidats: candidatsDesGr,
    cles: GR_RACONTES.map(String),
  },
  {
    nom: 'zones',
    version: 1,
    consigne: CONSIGNE_ZONE,
    candidats: () => candidatsDesZones(),
    cles: ZONES.map((z) => z.id),
  },
  // En dernier : le budget du jour va d'abord aux étapes et aux zones.
  {
    nom: 'itineraires',
    version: 1,
    consigne: CONSIGNE_ITINERAIRE,
    candidats: () => candidatsDesItineraires(),
  },
]
