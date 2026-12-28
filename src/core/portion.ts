import { chainWays } from './chainage.ts'
import { resumeObjectif } from './objectifs.ts'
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
}

interface Choix {
  /** Distance que la personne veut marcher. */
  distanceMetres: number
  /** Traversée : on ressort à l'autre bout. Sinon, on revient sur ses pas. */
  traversee: boolean
  stepMeters?: number
}

/**
 * Les échantillons de l'itinéraire dans le sens de la marche, un tableau par
 * morceau d'un seul tenant (`chainWays`).
 */
function morceaux(itinerary: Itinerary, samples: Sample[]): Sample[][] {
  const parChemin = new Map<number, Sample[]>()
  for (const s of samples) {
    if (!s.itineraryIds.includes(itinerary.osmRelationId)) continue
    const liste = parChemin.get(s.wayId)
    if (liste) liste.push(s)
    else parChemin.set(s.wayId, [s])
  }
  const sortie: Sample[][] = []
  for (const maillon of chainWays(itinerary.ways)) {
    const liste = parChemin.get(maillon.wayId) ?? []
    const dansLeSens = maillon.reversed ? [...liste].reverse() : liste
    const courant = sortie[sortie.length - 1]
    if (maillon.newPiece || !courant) sortie.push([...dansLeSens])
    else courant.push(...dansLeSens)
  }
  return sortie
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
  const portion = traversee ? distanceMetres : distanceMetres / 2
  const taille = Math.max(1, Math.round(portion / stepMeters))
  let meilleure: Sample[] = []
  let meilleurs = 0
  for (const morceau of morceaux(itinerary, samples)) {
    const largeur = Math.min(taille, morceau.length)
    let aFaire = 0
    for (let i = 0; i < morceau.length; i++) {
      if (!morceau[i]?.done) aFaire++
      if (i >= largeur && !morceau[i - largeur]?.done) aFaire--
      if (i >= largeur - 1 && aFaire > meilleurs) {
        meilleurs = aFaire
        meilleure = morceau.slice(i - largeur + 1, i + 1)
      }
    }
  }
  const premier = meilleure[0]
  const dernier = meilleure[meilleure.length - 1]
  if (!premier || !dernier) return null

  const marches = new Set(meilleure)
  const apres = samples.map((s) => (marches.has(s) ? { ...s, done: true } : s))
  const longueur = meilleure.length * stepMeters
  return {
    portionMetres: longueur,
    marcheMetres: traversee ? longueur : longueur * 2,
    gagnesMetres: meilleurs * stepMeters,
    gagnePct:
      resumeObjectif(itinerary, apres, stepMeters).pct -
      resumeObjectif(itinerary, samples, stepMeters).pct,
    depart: [premier.lon, premier.lat],
    arrivee: [dernier.lon, dernier.lat],
  }
}
