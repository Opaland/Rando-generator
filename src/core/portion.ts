import { chainWays } from './chainage.ts'
import { idsDesCheminsFermes } from './fermeture.ts'
import { distanceMeters } from './geo.ts'
import { resumeObjectif } from './objectifs.ts'
import { metresDe } from './sampling.ts'
import type { Itinerary, LonLat, Sample } from './types.ts'
import { STEP_METERS } from './types.ts'

export interface PortionProposee {
  /** Longueur de balisage à suivre. */
  portionMetres: number
  /** Distance à marcher : la portion, deux fois en aller-retour. */
  marcheMetres: number
  /** Ce qui, dedans, n'est pas encore parcouru. */
  gagnesMetres: number
  /** Ce que la progression de l'itinéraire prendrait. */
  gagnePct: number
  depart: LonLat
  arrivee: LonLat
  /** Elle passe par un tronçon marqué fermé dans OpenStreetMap (#1104). */
  ferme: boolean
}

interface Choix {
  /** Distance que la personne veut marcher. */
  distanceMetres: number
  /** Traversée : on ressort à l'autre bout. Sinon, on revient sur ses pas. */
  traversee: boolean
  stepMeters?: number
}

interface Point {
  sample: Sample
  /** Mètres de chemin que cet échantillon représente (`metresDe`). */
  metres: number
}

interface Morceau {
  points: Point[]
  /** Une boucle : la fenêtre peut passer par son point de départ. */
  ferme: boolean
}

/** L'itinéraire dans le sens de la marche, par morceaux d'un seul tenant. */
function morceaux(itinerary: Itinerary, samples: Sample[]): Morceau[] {
  const parChemin = new Map<number, Sample[]>()
  for (const s of samples) {
    if (!s.itineraryIds.includes(itinerary.osmRelationId)) continue
    const liste = parChemin.get(s.wayId)
    if (liste) liste.push(s)
    else parChemin.set(s.wayId, [s])
  }
  const chemins = new Map(itinerary.ways.map((w) => [w.osmWayId, w.coords]))
  const sortie: (Morceau & { debut: LonLat; fin: LonLat })[] = []
  for (const maillon of chainWays(itinerary.ways)) {
    const coords = chemins.get(maillon.wayId) ?? []
    const tracee = maillon.reversed ? [...coords].reverse() : coords
    const liste = parChemin.get(maillon.wayId) ?? []
    const points = (maillon.reversed ? [...liste].reverse() : liste).map((sample) => ({
      sample,
      metres: metresDe(sample, STEP_METERS),
    }))
    const debut = tracee[0]
    const fin = tracee[tracee.length - 1]
    if (!debut || !fin) continue
    const courant = sortie[sortie.length - 1]
    if (maillon.newPiece || !courant) sortie.push({ points, ferme: false, debut, fin })
    else {
      courant.points.push(...points)
      courant.fin = fin
    }
  }
  return sortie.map(({ points, debut, fin }) => ({
    points,
    ferme: distanceMeters(debut, fin) < 1,
  }))
}

/** La fenêtre d'au plus `longueur` mètres qui contient le plus à faire. */
function meilleureFenetre(liste: Morceau[], longueur: number): Point[] {
  let meilleure: Point[] = []
  let meilleurs = 0
  for (const { points, ferme } of liste) {
    const n = points.length
    const tour = ferme ? [...points, ...points.slice(0, -1)] : points
    let debut = 0
    let total = 0
    let aFaire = 0
    for (let i = 0; i < tour.length; i++) {
      const entrant = tour[i] as Point
      total += entrant.metres
      if (!entrant.sample.done) aFaire += entrant.metres
      // Jamais deux fois le même point, et au moins un. La tolérance d'un
      // mètre absorbe les arrondis du calcul des longueurs.
      while (debut < i && (total > longueur + 1 || i - debut >= n)) {
        const sortant = tour[debut] as Point
        total -= sortant.metres
        if (!sortant.sample.done) aFaire -= sortant.metres
        debut++
      }
      if (aFaire > meilleurs + 1e-6) {
        meilleurs = aFaire
        meilleure = tour.slice(debut, i + 1)
      }
    }
  }
  // Ce qui est déjà fait aux deux bouts se marcherait pour rien.
  const rangs = meilleure.flatMap((p, i) => (p.sample.done ? [] : [i]))
  return meilleure.slice(rangs[0], (rangs[rangs.length - 1] ?? -1) + 1)
}

/**
 * La portion de balisage qui fait le plus avancer, pour une distance donnée
 * (#802). Rien n'est tracé : c'est une fenêtre glissée le long de
 * l'itinéraire existant, qui ne franchit jamais une coupure. `null` quand il
 * ne reste rien.
 */
export function portionQuiAvanceLePlus(
  itinerary: Itinerary,
  samples: Sample[],
  { distanceMetres, traversee, stepMeters = STEP_METERS }: Choix,
): PortionProposee | null {
  const fenetre = meilleureFenetre(
    morceaux(itinerary, samples),
    traversee ? distanceMetres : distanceMetres / 2,
  )
  const premier = fenetre[0]?.sample
  const dernier = fenetre[fenetre.length - 1]?.sample
  if (!premier || !dernier) return null

  const fermes = idsDesCheminsFermes(itinerary)
  const marches = new Set(fenetre.map((p) => p.sample))
  const apres = samples.map((s) => (marches.has(s) ? { ...s, done: true } : s))
  let longueur = 0
  let gagnes = 0
  for (const { sample, metres } of fenetre) {
    longueur += metres
    if (!sample.done) gagnes += metres
  }
  return {
    portionMetres: longueur,
    marcheMetres: traversee ? longueur : longueur * 2,
    gagnesMetres: gagnes,
    gagnePct:
      resumeObjectif(itinerary, apres, stepMeters).pct -
      resumeObjectif(itinerary, samples, stepMeters).pct,
    depart: [premier.lon, premier.lat],
    arrivee: [dernier.lon, dernier.lat],
    ferme: fenetre.some(({ sample }) => fermes.has(sample.wayId)),
  }
}
