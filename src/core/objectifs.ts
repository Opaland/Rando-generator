import { chainWays } from './chainage.ts'
import { groupesQuiSeTouchent } from './connected.ts'
import { etatDesFermetures, fermeturesEmpruntees, type EtatDesFermetures } from './fermeture.ts'
import { distanceMeters } from './geo.ts'
import { metresDe, partFaite, slicePolyline } from './sampling.ts'
import type { Itinerary, LonLat, Sample } from './types.ts'
import { STEP_METERS } from './types.ts'

/**
 * Mode « objectif » (issue #13).
 *
 * Le tableau de bord constate ; il ne motive pas. « 43 % » laisse
 * l'utilisateur devant une carte et cinquante itinéraires entamés. Épingler
 * un itinéraire, c'est répondre à la seule question qui reste : *qu'est-ce
 * qu'il me manque, et où ?*
 *
 * On ne calcule rien de neuf — les échantillons du matching portent déjà
 * l'information. On la regroupe en tronçons continus, parce qu'un tronçon
 * est ce qu'on va effectivement marcher, là où un pourcentage ne se marche
 * pas.
 */

/**
 * Nombre de tronçons rendus. Un GR de 800 km entamé par morceaux en produit
 * des centaines : la liste deviendrait le problème qu'elle prétend résoudre.
 * Les plus longs d'abord — ce sont ceux qui font avancer.
 */
export const MAX_TRONCONS = 8

interface TronconRestant {
  wayId: number
  /** Tous les chemins qu'il emprunte : recollé, il en a plusieurs. */
  wayIds: number[]
  meters: number
  /** Premier point non parcouru : c'est là qu'on se gare. */
  start: LonLat
  /** Dernier point non parcouru : c'est là qu'on ressort. */
  end: LonLat
}

export interface ResumeObjectif {
  itineraryId: number
  doneMeters: number
  remainingMeters: number
  pct: number
  troncons: TronconRestant[]
}

/**
 * Un tronçon restant, avec de quoi retrouver sa géométrie sur le chemin : les
 * rangs de son premier et de son dernier échantillon. Le k-ième échantillon
 * d'un chemin est à k × pas de son départ (`sampleWay`) — la convention que
 * `mapdata.ts` tient déjà pour peindre le parcouru.
 */
interface TronconSitue extends TronconRestant {
  rangDebut: number
  rangFin: number
  /** Le dernier échantillon du chemin en est : le tronçon va jusqu'au bout. */
  jusquAuBout: boolean
}

/**
 * Tous les tronçons non parcourus d'un itinéraire, dans l'ordre des
 * échantillons. **La** lecture de ce qui reste : la liste des objectifs et
 * le fichier à emporter (#801) en partent tous les deux, pour qu'il n'y ait
 * pas deux façons de dire « non parcouru » (§4ter).
 */
function tronconsSitues(
  itinerary: Itinerary,
  samples: Sample[],
  stepMeters: number,
): TronconSitue[] {
  const id = itinerary.osmRelationId
  const troncons: TronconSitue[] = []
  const rangs = new Map<number, number>()
  let courant: TronconSitue | null = null

  const cloturer = () => {
    if (courant) troncons.push(courant)
    courant = null
  }

  for (const sample of samples) {
    if (!sample.itineraryIds.includes(id)) continue
    const rang = rangs.get(sample.wayId) ?? 0
    rangs.set(sample.wayId, rang + 1)
    if (sample.done) {
      cloturer()
      continue
    }
    const point: LonLat = [sample.lon, sample.lat]
    if (courant && courant.wayId === sample.wayId) {
      courant.meters += metresDe(sample, stepMeters)
      courant.end = point
      courant.rangFin = rang
    } else {
      cloturer()
      courant = {
        wayId: sample.wayId,
        wayIds: [sample.wayId],
        // En mètres de chemin (#971) : chaque chemin commence par un
        // échantillon, et les compter pour cent mètres gonflait les courts.
        meters: metresDe(sample, stepMeters),
        start: point,
        end: point,
        rangDebut: rang,
        rangFin: rang,
        jusquAuBout: false,
      }
    }
  }
  cloturer()
  for (const t of troncons) t.jusquAuBout = t.rangFin + 1 === rangs.get(t.wayId)
  return troncons
}

/**
 * Tronçons restant à parcourir sur un itinéraire, du plus long au plus court.
 *
 * Deux tronçons de *ways* différents ne sont recollés que s'ils **se
 * touchent**, à un mètre : la continuité est constatée, pas supposée. Ils ne
 * l'étaient jamais, et OpenStreetMap découpe un sentier à chaque
 * intersection : dix kilomètres jamais marchés s'annonçaient « 100 m d'un
 * trait » (relecture du 29/12).
 *
 * Un demi-pas de part et d'autre, comme `seulTenant.ts` : un seul échantillon
 * parcouru entre deux tronçons les sépare. Et groupés avant d'être chaînés :
 * le chaînage repart d'un bout libre pour le premier morceau seulement, et
 * couperait les suivants là où la liste les prend.
 */
export function tronconsRestants(
  itinerary: Itinerary,
  samples: Sample[],
  stepMeters: number = STEP_METERS,
): TronconRestant[] {
  const situes = tronconsSitues(itinerary, samples, stepMeters)
  const chemins = new Map(itinerary.ways.map((way) => [way.osmWayId, way.coords]))
  const portions = situes.map((t) =>
    slicePolyline(
      chemins.get(t.wayId) ?? [],
      (t.rangDebut - 0.5) * stepMeters,
      t.jusquAuBout ? Infinity : (t.rangFin + 0.5) * stepMeters,
    ),
  )
  // Sans géométrie, rien ne dit ce qui se touche : le tronçon reste seul.
  const restants: TronconRestant[] = situes.filter((_, i) => (portions[i]?.length ?? 0) < 2)
  for (const groupe of groupesQuiSeTouchent(portions.map((p) => (p.length < 2 ? [] : p)))) {
    let courant: TronconRestant | null = null
    // L'identifiant est un rang : un chemin peut porter deux tronçons.
    const maillons = chainWays(groupe.map((i) => ({ osmWayId: i, coords: portions[i] ?? [] })))
    for (const { wayId: rang, reversed, newPiece } of maillons) {
      const t = situes[rang]
      if (!t) continue
      const [start, end] = reversed ? [t.end, t.start] : [t.start, t.end]
      if (courant && !newPiece) {
        courant.meters += t.meters
        courant.wayIds.push(t.wayId)
        courant.end = end
      } else {
        courant = { wayId: t.wayId, wayIds: [t.wayId], meters: t.meters, start, end }
        restants.push(courant)
      }
    }
  }
  return restants
    .sort((a, b) => b.meters - a.meters)
    .slice(0, MAX_TRONCONS)
    .map(({ wayId, wayIds, meters, start, end }) => ({ wayId, wayIds, meters, start, end }))
}

/**
 * Ce qu'il reste à marcher, en polylignes à emporter (#801).
 *
 * Deux choses distinguent ce fichier de la liste des objectifs, et aucune
 * ne change ce qui est compté :
 *
 * - **tout** y est, pas les `MAX_TRONCONS` plus longs : la liste est un plan
 *   qu'on lit, le fichier est ce qu'on suit ;
 * - chaque portion suit **la géométrie du chemin**, sommets compris, et va du
 *   dernier échantillon fait avant le trou au premier fait après — c'est
 *   exactement ce que la carte ne peint pas en « parcouru ». Elle est donc
 *   plus longue d'un pas que les mètres annoncés, qui comptent des
 *   échantillons : le fichier rejoint ce qui est déjà marché au lieu de
 *   commencer cent mètres plus loin.
 *
 * Comme dans la liste, deux portions qui **se touchent** sont recollées, dans
 * le sens de la marche, par le chaînage qui fait déjà la géométrie d'un itinéraire
 * (`chainWays`). La continuité n'est pas promise, elle est constatée :
 * mêmes extrémités, au mètre. Sans cela, un GR jamais commencé partirait
 * en autant de traces qu'OpenStreetMap y compte de chemins.
 */
export function portionsRestantes(
  itinerary: Itinerary,
  samples: Sample[],
  stepMeters: number = STEP_METERS,
): LonLat[][] {
  const chemins = new Map(itinerary.ways.map((way) => [way.osmWayId, way.coords]))
  const morceaux: { osmWayId: number; coords: LonLat[] }[] = []
  for (const troncon of tronconsSitues(itinerary, samples, stepMeters)) {
    const coords = chemins.get(troncon.wayId)
    if (!coords) continue
    // `slicePolyline` ramène les bornes dans le chemin : un trou qui touche
    // le départ ou l'arrivée va jusqu'au bout, sans rien inventer au-delà.
    const portion = slicePolyline(
      coords,
      (troncon.rangDebut - 1) * stepMeters,
      (troncon.rangFin + 1) * stepMeters,
    )
    // L'identifiant n'est qu'un rang : deux trous du même chemin sont deux
    // morceaux, et le chaînage ne les distingue que par là.
    if (portion.length >= 2) morceaux.push({ osmWayId: morceaux.length, coords: portion })
  }

  const portions: LonLat[][] = []
  for (const maillon of chainWays(morceaux)) {
    const morceau = morceaux[maillon.wayId]
    if (!morceau) continue
    const points = maillon.reversed ? [...morceau.coords].reverse() : morceau.coords
    const courante = portions[portions.length - 1]
    if (maillon.newPiece || !courante) {
      portions.push([...points])
    } else {
      // Le point de jonction est déjà posé.
      courante.push(...points.slice(1))
    }
  }
  return portions
}

/**
 * Les fermetures que `portionsRestantes` emporte (#1121).
 * Toutes, comme le fichier : la liste des objectifs s'arrête aux plus longs.
 */
export function fermesDansLeReste(
  itinerary: Itinerary,
  samples: Sample[],
  zone: readonly Itinerary[] = [],
  stepMeters: number = STEP_METERS,
): EtatDesFermetures {
  const etat = etatDesFermetures(itinerary, zone)
  if (etat.fermes.length === 0) return etat
  const troncons = tronconsSitues(itinerary, samples, stepMeters)
  if (itinerary.network === 'PERSO') {
    // Un seul chemin perso pour tout le tracé : ce sont les pas du reste qui
    // disent quels chemins d'OpenStreetMap il emprunte encore (#1128).
    const chemins = new Map(itinerary.ways.map((way) => [way.osmWayId, way.coords]))
    const pas = troncons.flatMap((t) =>
      pasEntre(
        chemins.get(t.wayId) ?? [],
        (t.rangDebut - 1) * stepMeters,
        (t.rangFin + 1) * stepMeters,
      ),
    )
    return { ...etat, fermes: fermeturesEmpruntees(pas, zone) }
  }
  const restants = new Set(troncons.map((t) => t.wayId))
  return { ...etat, fermes: etat.fermes.filter((f) => restants.has(f.osmWayId)) }
}

/**
 * Les pas **entiers** que touche une portion du chemin. `slicePolyline` coupe
 * le premier et le dernier, et un pas coupé ne se reconnaît plus.
 */
function pasEntre(coords: LonLat[], debut: number, fin: number): [LonLat, LonLat][] {
  const pas: [LonLat, LonLat][] = []
  let cumul = 0
  for (let i = 1; i < coords.length; i++) {
    const a = coords[i - 1] as LonLat
    const b = coords[i] as LonLat
    const suite = cumul + distanceMeters(a, b)
    if (cumul < fin && suite > debut) pas.push([a, b])
    cumul = suite
  }
  return pas
}

/** Ce qu'il reste sur un objectif : des mètres, un pourcentage, des tronçons. */
export function resumeObjectif(
  itinerary: Itinerary,
  samples: Sample[],
  stepMeters: number = STEP_METERS,
): ResumeObjectif {
  const miens = samples.filter((s) =>
    s.itineraryIds.includes(itinerary.osmRelationId),
  )
  // En mètres de chemin, comme le tableau de bord et la fiche (#971) : un
  // objectif ne doit pas annoncer un autre « reste » que sa propre fiche.
  let faits = 0
  let total = 0
  for (const s of miens) {
    const metres = metresDe(s, stepMeters)
    total += metres
    if (s.done) faits += metres
  }
  return {
    itineraryId: itinerary.osmRelationId,
    doneMeters: faits,
    remainingMeters: total - faits,
    // Sans échantillon, il n'y a pas de progression à annoncer — surtout pas
    // un « NaN % » né d'une division par zéro.
    pct: partFaite(faits, total),
    troncons: tronconsRestants(itinerary, samples, stepMeters),
  }
}
