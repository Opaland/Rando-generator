import { largestWalkedRun } from './connected.ts'
import { formatKm } from '../lib/format.ts'
import { estUnReseauDeSentiers } from './network.ts'
import { portionsRestantes } from './objectifs.ts'
import { metresDe, slicePolyline } from './sampling.ts'
import type { Itinerary, LonLat, Sample } from './types.ts'
import { STEP_METERS } from './types.ts'

/**
 * La continuité de ce qu'on a parcouru (#807) : 40 % d'un GR en un seul
 * morceau et 40 % en dix morceaux épars se lisaient pareil.
 *
 * Aucun seuil ici (décision de Cédric, 29/12) : un trou est ce que la
 * complétion compte comme non parcouru, lu dans `portionsRestantes`, la
 * source du fichier « Emporter ce qu'il reste ».
 *
 * Des morceaux qui **se touchent** n'en font qu'un, quel que soit l'ordre des
 * chemins dans OpenStreetMap : ni le départ d'une boucle ni un embranchement
 * ne coupent. Une coupure du tracé lui-même n'est pas un trou, il n'y a rien
 * à y marcher ; mais elle n'est pas enjambée non plus : on ne sait pas ce qui
 * a été marché entre les deux bords.
 */
export interface SeulTenant {
  /** Le plus long morceau parcouru, dans l'unité des pourcentages (#971). */
  plusLongMetres: number
  /** Combien de morceaux parcourus ne se touchent pas. */
  morceaux: number
  trous: number
}

interface Troncon {
  coords: LonLat[]
  metres: number
}

/** Les suites d'échantillons faits, chemin par chemin, avec leur géométrie. */
function tronconsFaits(
  itinerary: Itinerary,
  samples: readonly Sample[],
  stepMeters: number,
): Troncon[] {
  const parChemin = new Map<number, Sample[]>()
  for (const s of samples) {
    if (!s.itineraryIds.includes(itinerary.osmRelationId)) continue
    const liste = parChemin.get(s.wayId)
    if (liste) liste.push(s)
    else parChemin.set(s.wayId, [s])
  }
  const chemins = new Map(itinerary.ways.map((w) => [w.osmWayId, w.coords]))
  const troncons: Troncon[] = []
  for (const [wayId, liste] of parChemin) {
    const coords = chemins.get(wayId) ?? []
    let debut = 0
    let metres = 0
    for (const [rang, sample] of liste.entries()) {
      if (!sample.done) continue
      if (!liste[rang - 1]?.done) {
        debut = rang
        metres = 0
      }
      metres += metresDe(sample, stepMeters)
      const dernier = rang === liste.length - 1
      if (!dernier && liste[rang + 1]?.done) continue
      // Un demi-pas de part et d'autre : deux tronçons séparés par un seul
      // échantillon manqué ne se touchent pas. Le dernier échantillon vaut
      // jusqu'au bout du chemin, sinon il ne toucherait jamais le suivant.
      const portion = slicePolyline(
        coords,
        (debut - 0.5) * stepMeters,
        dernier ? Infinity : (rang + 0.5) * stepMeters,
      )
      if (portion.length >= 2) troncons.push({ coords: portion, metres })
    }
  }
  return troncons
}

/**
 * Regroupe les tracés qui se touchent ; rend leurs rangs, groupe par groupe.
 *
 * « Se toucher » a déjà sa règle, dans `largestWalkedRun` : on lui redemande
 * le plus grand ensemble jusqu'à épuisement plutôt que de la réécrire (§4ter).
 * `chainWays` ne suffit pas : après une coupure il repart du premier chemin
 * venu, parfois au milieu d'un morceau, qu'il rend alors en deux.
 */
function groupesQuiSeTouchent(itinerary: Itinerary, traces: LonLat[][]): number[][] {
  const groupes: number[][] = []
  let restants = traces.map((coords, osmWayId) => ({ osmWayId, coords }))
  while (restants.length > 0) {
    const { wayIds } = largestWalkedRun(
      [{ ...itinerary, ways: restants }],
      restants.map(({ osmWayId }) => ({
        lon: 0,
        lat: 0,
        wayId: osmWayId,
        itineraryIds: [itinerary.osmRelationId],
        done: true,
      })),
    )
    if (wayIds.length === 0) break
    groupes.push(wayIds)
    const pris = new Set(wayIds)
    restants = restants.filter((t) => !pris.has(t.osmWayId))
  }
  return groupes
}

/**
 * `null` quand il n'y a rien à en dire : rien de parcouru, ou un réseau de
 * sentiers, dont les morceaux disjoints ne sont pas des trous (#911). Un
 * itinéraire coché à la main ne produit aucun échantillon : il ne compte pas.
 */
export function seulTenant(
  itinerary: Itinerary,
  samples: Sample[],
  stepMeters: number = STEP_METERS,
): SeulTenant | null {
  if (estUnReseauDeSentiers(itinerary)) return null
  const faits = tronconsFaits(itinerary, samples, stepMeters)
  if (faits.length === 0) return null
  const longueurs = groupesQuiSeTouchent(
    itinerary,
    faits.map((t) => t.coords),
  ).map((rangs) => rangs.reduce((total, rang) => total + (faits[rang]?.metres ?? 0), 0))
  return {
    plusLongMetres: Math.max(...longueurs),
    morceaux: longueurs.length,
    trous: groupesQuiSeTouchent(
      itinerary,
      portionsRestantes(itinerary, samples, stepMeters),
    ).length,
  }
}

/** La phrase de la fiche. */
export function phraseDuSeulTenant({ plusLongMetres, morceaux, trous }: SeulTenant): string {
  if (trous === 0 && morceaux === 1) return 'Parcouru d’un seul tenant, sans aucun trou.'
  const debut = `Plus long morceau d’un seul tenant : ${formatKm(plusLongMetres)}`
  // Tout est fait, et pourtant en plusieurs morceaux : c'est le tracé qui est
  // coupé. Le taire ferait chercher un trou qui n'existe pas.
  if (trous === 0) return `${debut} ; il ne reste aucun trou, le tracé lui-même est coupé.`
  return `${debut} ; il reste ${trous} ${trous > 1 ? 'trous' : 'trou'}.`
}
