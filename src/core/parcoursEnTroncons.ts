import { displayName } from '../lib/format.ts'
import { metresDe, partFaite, polylineLengthMeters } from './sampling.ts'
import { pourChercher } from './texte.ts'
import { STEP_METERS, type Itinerary, type PartieDe, type Sample } from './types.ts'

/**
 * Un long parcours vu comme un seul objet (#912).
 *
 * OSM découpe un GR en relations — douze pour le GR 70 — et la liste les
 * montrait éparses, mêlées aux autres, sans rien pour dire « où en suis-je
 * du GR 70 ? ». Depuis la PR #969 chaque tronçon sait de quel parcours il
 * fait partie (`partieDe`) ; ce module les rassemble.
 *
 * Il ne range que ce qui est **chargé** : dans une zone départementale, un
 * GR n'a que ses tronçons d'ici. L'écran doit le dire, il ne peut pas
 * annoncer le total du parcours entier.
 */
export interface ParcoursEnTroncons {
  osmRelationId: number
  ref: string | null
  name: string | null
  /** Dans l'ordre de la marche : voir `dansLOrdreDeLaMarche`. */
  troncons: Itinerary[]
}

/**
 * Rassemble les tronçons d'un même parcours.
 *
 * Un tronçon partagé par deux parcours paraît dans **les deux** : sinon l'un
 * d'eux annoncerait un total et un compte de tronçons faux (le Tour des
 * Coteaux du Lyonnais, 49,7 km et trois tronçons sur six). Le total de la
 * zone n'en est pas gonflé, il se compte ailleurs, par chemin. Un parcours
 * réduit à un tronçon n'est pas un groupe.
 */
export function grouperLesTroncons(itineraires: Itinerary[]): {
  parcours: ParcoursEnTroncons[]
  seuls: Itinerary[]
} {
  const groupes = new Map<number, { mere: PartieDe; membres: Membre[] }>()
  for (const itin of itineraires) {
    for (const mere of itin.partieDe ?? []) {
      const groupe = groupes.get(mere.osmRelationId) ?? { mere, membres: [] }
      groupe.membres.push({ itin, rang: mere.rang })
      groupes.set(mere.osmRelationId, groupe)
    }
  }

  const parcours: ParcoursEnTroncons[] = []
  const ranges = new Set<Itinerary>()
  for (const { mere, membres } of groupes.values()) {
    if (membres.length < 2) continue
    const troncons = dansLOrdreDeLaMarche(membres)
    for (const t of troncons) ranges.add(t)
    parcours.push({
      osmRelationId: mere.osmRelationId,
      ref: mere.ref,
      name: mere.name,
      troncons,
    })
  }
  return { parcours, seuls: itineraires.filter((i) => !ranges.has(i)) }
}

interface Membre {
  itin: Itinerary
  rang: number
}

/**
 * Les tronçons bout à bout, par leurs villes ; à défaut, le rang d'OSM.
 *
 * Le rang seul se trompe : le GR 70 range « Le Puy – Le Monastier » en
 * onzième, alors qu'on commence par là. On suit donc « l'arrivée de l'un est
 * le départ de l'autre », en partant des tronçons où personne n'arrive. Une
 * variante qui double une étape ne trouve plus sa place dans la chaîne et
 * vient après elle. Les chaînes se rangent entre elles par leur plus petit
 * rang.
 */
function dansLOrdreDeLaMarche(membres: Membre[]): Itinerary[] {
  const parRang = [...membres].sort((a, b) => a.rang - b.rang)
  const depart = (m: Membre) => pourChercher(m.itin.extremites?.depart ?? '')
  const arrivee = (m: Membre) => pourChercher(m.itin.extremites?.arrivee ?? '')
  const arrivees = new Set(parRang.map(arrivee).filter(Boolean))
  const tetes = parRang.filter((m) => !arrivees.has(depart(m)))

  const restants = new Set(parRang)
  const chaines: Membre[][] = []
  // Les têtes d'abord ; puis ce qu'aucune n'a atteint — variantes, boucles.
  for (const tete of [...tetes, ...parRang]) {
    const chaine: Membre[] = []
    let courant: Membre | undefined = tete
    while (courant && restants.delete(courant)) {
      chaine.push(courant)
      const but = arrivee(courant)
      courant = but ? parRang.find((m) => restants.has(m) && depart(m) === but) : undefined
    }
    if (chaine.length > 0) chaines.push(chaine)
  }
  const debut = (chaine: Membre[]) => Math.min(...chaine.map((m) => m.rang))
  return chaines
    .sort((a, b) => debut(a) - debut(b))
    .flat()
    .map((m) => m.itin)
}

export interface AvancementDuParcours {
  total: number
  /** Mesuré par les traces. */
  fait: number
  /** Coché à la main, et pas déjà mesuré. */
  declare: number
  reste: number
  /** Celui des traces seules. */
  pct: number
}

type Echantillon = Pick<Sample, 'wayId' | 'done' | 'itineraryIds' | 'metres'>

/**
 * Les échantillons de chaque chemin. Rangés une fois par calcul : chaque long
 * parcours relisait sinon tous ceux de la zone (#1127).
 */
function rangerParChemin(samples: readonly Echantillon[]): Map<number, Echantillon[]> {
  const deja = dejaRanges.get(samples)
  if (deja) return deja
  const ranges = new Map<number, Echantillon[]>()
  for (const s of samples) {
    const seau = ranges.get(s.wayId)
    if (seau) seau.push(s)
    else ranges.set(s.wayId, [s])
  }
  dejaRanges.set(samples, ranges)
  return ranges
}

const dejaRanges = new WeakMap<readonly Echantillon[], Map<number, Echantillon[]>>()

/**
 * Fait et total d'un ensemble de tronçons, un chemin partagé compté une fois.
 *
 * La même règle que les totaux du tableau de bord (`computeCompletion`,
 * #971) : chaque échantillon pèse sa part de la longueur de son chemin.
 *
 * Le **déclaré** (« je l'ai déjà fait », sans trace) se compte à part, comme
 * dans `chiffresDeCompletion` : la mesure prime, et le pourcentage ne bouge
 * pas (#158). Il n'est en revanche plus à faire : `reste` l'exclut (#994).
 */
export function avancementDuParcours(
  troncons: Itinerary[],
  samples: readonly Echantillon[],
  coches: ReadonlySet<number> = new Set(),
): AvancementDuParcours {
  const chemins = new Set<number>()
  let total = 0
  for (const { ways } of troncons) {
    for (const way of ways) {
      if (chemins.has(way.osmWayId)) continue
      chemins.add(way.osmWayId)
      total += polylineLengthMeters(way.coords)
    }
  }
  let faits = 0
  let declares = 0
  let vus = 0
  const ranges = rangerParChemin(samples)
  for (const s of [...chemins].flatMap((id) => ranges.get(id) ?? [])) {
    const metres = metresDe(s, STEP_METERS)
    vus += metres
    if (s.done) faits += metres
    else if (s.itineraryIds.some((id) => coches.has(id))) declares += metres
  }
  const pct = partFaite(faits, vus)
  const fait = (pct / 100) * total
  const declare = vus === 0 ? 0 : (declares / vus) * total
  return { total, fait, declare, reste: Math.max(0, total - fait - declare), pct }
}

/** « Luc – Langogne » : dans son parcours, un tronçon se reconnaît à ses villes. */
export function nomDuTroncon(itin: Itinerary): string {
  if (itin.extremites) return `${itin.extremites.depart} – ${itin.extremites.arrivee}`
  return itin.name ?? displayName(itin)
}

/**
 * Le titre de chaque tronçon, distinct des autres quand OSM le permet.
 *
 * Sept tronçons du GR 34 vont de La Rance à Erquy : leurs villes ne les
 * distinguent pas, leur nom si (« variante pointe du Nick »). Quand un titre
 * revient, c'est donc le nom entier qui sert.
 */
export function titresDesTroncons(troncons: Itinerary[]): Map<number, string> {
  const compte = new Map<string, number>()
  for (const t of troncons) {
    const titre = nomDuTroncon(t)
    compte.set(titre, (compte.get(titre) ?? 0) + 1)
  }
  return new Map(
    troncons.map((t) => {
      const titre = nomDuTroncon(t)
      return [t.osmRelationId, (compte.get(titre) ?? 0) > 1 ? (t.name ?? titre) : titre]
    }),
  )
}

/**
 * Le total compte-t-il des variantes ? Il le dit alors : qui a marché tout
 * le tracé principal du GR 34 lirait sinon « reste 70 km » sans comprendre.
 * Lu dans le nom, faute de mieux : OSM ne les marque pas autrement ici.
 */
export function aDesVariantes(troncons: Itinerary[]): boolean {
  return troncons.some((t) => /\bvariante?\b/i.test(t.name ?? ''))
}

/**
 * Ce que la recherche lit en plus du nom : ses parcours et ses villes.
 * « Tignes – Briançon » ne porte pas « GR 5 » ; qui cherche « GR 5 » le veut.
 */
export function texteDesParcours(itin: Itinerary): string {
  return [
    ...(itin.partieDe ?? []).flatMap((p) => [p.ref, p.name]),
    itin.extremites?.depart,
    itin.extremites?.arrivee,
  ]
    .filter(Boolean)
    .join(' ')
}
