import { polylineLengthMeters } from './sampling.ts'
import { estUnReseauDeSentiers } from './network.ts'
import { vientDOpenStreetMap } from './provenance.ts'
import { jsonStable, texteAMontrer, type Candidat } from './textesDeNuit.ts'
import type { Itinerary, TrailWay } from './types.ts'

/**
 * Ce que Claude a le droit de dire d'un GR ou d'un GR de Pays (#795), et que
 * sa fiche ne dit pas déjà : d'où à où, de quel parcours il est un tronçon,
 * sur quelle sorte de voies il passe, et quels autres itinéraires il suit ou
 * croise. La nuit calcule ces faits sur l'extrait de zone publié avec le site,
 * l'application sur la zone ouverte, par cette même fonction (§4ter).
 *
 * Rien sur le sol, le dénivelé, la durée ou l'effort : la fiche les affiche.
 */
export interface FaitsDItineraire {
  ref: string | null
  nom: string | null
  km: number
  depart: string | null
  arrivee: string | null
  tronconDe: string[]
  /** Part de la longueur ; une part nulle n'y est pas. « Pourcent » dans le nom permet d'écrire « % » (`nombresInconnus`). */
  voiesPourcent: Partial<Record<Voie, number>>
  /** Les itinéraires qui empruntent les mêmes chemins, et sur combien de kilomètres. */
  suitAussi: { itineraire: string; km: number }[]
  /** Les GR numérotés qui touchent ce tracé sans le suivre. */
  croise: string[]
}

type Voie =
  | 'sentiersEtCheminsPietons'
  | 'pistesAgricolesOuForestieres'
  | 'routesEtRues'
  | 'voiesCyclables'
  | 'autresOuInconnues'

/** Les `highway` d'OpenStreetMap, par ce qu'on y rencontre à pied. */
const VOIES: Readonly<Record<string, Voie>> = {
  path: 'sentiersEtCheminsPietons',
  footway: 'sentiersEtCheminsPietons',
  bridleway: 'sentiersEtCheminsPietons',
  steps: 'sentiersEtCheminsPietons',
  ladder: 'sentiersEtCheminsPietons',
  via_ferrata: 'sentiersEtCheminsPietons',
  track: 'pistesAgricolesOuForestieres',
  cycleway: 'voiesCyclables',
  motorway: 'routesEtRues',
  trunk: 'routesEtRues',
  trunk_link: 'routesEtRues',
  primary: 'routesEtRues',
  primary_link: 'routesEtRues',
  secondary: 'routesEtRues',
  secondary_link: 'routesEtRues',
  tertiary: 'routesEtRues',
  tertiary_link: 'routesEtRues',
  unclassified: 'routesEtRues',
  residential: 'routesEtRues',
  living_street: 'routesEtRues',
  service: 'routesEtRues',
  pedestrian: 'routesEtRues',
}

/**
 * Trois seuils de présentation, au jugement (§2) : ils disent de quoi le texte
 * parle, aucun nombre n'en dépend.
 * - sous 5 km, un tronçon n'a rien à raconter que son nom ne dise ;
 * - sous 1 km en commun, deux itinéraires se touchent plutôt qu'ils ne se suivent ;
 * - cinq noms par liste : au-delà, le texte devient un annuaire.
 */
const LONGUEUR_MINIMALE_METRES = 5_000
const SUIVRE_METRES = 1_000
const NOMS_PAR_LISTE = 5

const unDecimal = (x: number): number => Math.round(x * 10) / 10

/** Le même numéro s'écrit « GR 7 » ou « GR7 » selon les relations. */
const nommer = (i: Itinerary): string | null =>
  i.ref?.trim().replace(/^(GRP?)\s?(?=\d)/, '$1 ') ?? i.name

const NUMERO_DE_GR = /^GR \d/

// Ni `localeCompare` ni l'ordre du fichier : la nuit et un navigateur doivent
// rendre la même liste, sans quoi le texte serait caché pour rien.
const parOrdreFixe = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0)

/** `null` : cet itinéraire n'a pas de présentation. */
export function faitsDItineraire(
  itineraire: Itinerary,
  zone: readonly Itinerary[],
): FaitsDItineraire | null {
  if (!sePresente(itineraire)) return null
  const sien = nommer(itineraire)

  const longueurs = new Map<number, number>()
  const parVoie = new Map<Voie, number>()
  const points: Points = { longitudes: new Set(), tous: new Set() }
  let total = 0
  for (const way of itineraire.ways) {
    const metres = polylineLengthMeters(way.coords)
    longueurs.set(way.osmWayId, metres)
    total += metres
    const voie = VOIES[way.tags?.highway ?? ''] ?? 'autresOuInconnues'
    parVoie.set(voie, (parVoie.get(voie) ?? 0) + metres)
    for (const [lon, lat] of way.coords) {
      points.longitudes.add(lon)
      points.tous.add(`${String(lon)},${String(lat)}`)
    }
  }
  if (total === 0) return null

  // Un même itinéraire est souvent plusieurs relations : ses chemins se
  // réunissent sous son nom avant d'être mesurés.
  const communs = new Map<string, Set<number>>()
  const touches = new Set<string>()
  for (const autre of zone) {
    if (autre.osmRelationId === itineraire.osmRelationId || !estUnVoisin(autre)) continue
    const nom = nommer(autre)
    if (nom === null || nom === sien) continue
    for (const way of autre.ways) {
      if (longueurs.has(way.osmWayId)) {
        const chemins = communs.get(nom) ?? new Set<number>()
        communs.set(nom, chemins.add(way.osmWayId))
      }
    }
    if (NUMERO_DE_GR.test(nom) && !touches.has(nom) && touche(autre.ways, points)) touches.add(nom)
  }
  const suitAussi = [...communs]
    .map(([nom, chemins]) => ({
      itineraire: nom,
      metres: [...chemins].reduce((somme, id) => somme + (longueurs.get(id) ?? 0), 0),
    }))
    .filter(({ metres }) => metres >= SUIVRE_METRES)
    .sort((a, b) => b.metres - a.metres || parOrdreFixe(a.itineraire, b.itineraire))
  const suivis = new Set(suitAussi.map((s) => s.itineraire))

  return {
    ref: itineraire.ref,
    nom: itineraire.name,
    // La longueur que la fiche affiche (#564).
    km: unDecimal(itineraire.totalMeters / 1000),
    depart: itineraire.extremites?.depart ?? null,
    arrivee: itineraire.extremites?.arrivee ?? null,
    tronconDe: [...new Set((itineraire.partieDe ?? []).flatMap((p) => p.name ?? p.ref ?? []))]
      .filter((nom) => nom !== itineraire.name)
      .sort(parOrdreFixe)
      .slice(0, NOMS_PAR_LISTE),
    voiesPourcent: Object.fromEntries(
      [...parVoie]
        .map(([voie, metres]) => [voie, Math.round((metres / total) * 100)] as const)
        .filter(([, part]) => part > 0),
    ),
    suitAussi: suitAussi
      .slice(0, NOMS_PAR_LISTE)
      .map(({ itineraire: nom, metres }) => ({ itineraire: nom, km: unDecimal(metres / 1000) })),
    croise: [...touches]
      .filter((nom) => !suivis.has(nom))
      .sort(parOrdreFixe)
      .slice(0, NOMS_PAR_LISTE),
  }
}

/** Les itinéraires présentés : GR et GR de Pays d'OpenStreetMap (#795). */
export function sePresente(i: Itinerary): boolean {
  return (
    (i.network === 'GR' || i.network === 'GRP') &&
    vientDOpenStreetMap(i) &&
    !estUnReseauDeSentiers(i) &&
    (i.ref !== null || i.name !== null) &&
    i.totalMeters >= LONGUEUR_MINIMALE_METRES
  )
}

function estUnVoisin(i: Itinerary): boolean {
  return (
    (i.network === 'GR' || i.network === 'GRP' || i.network === 'INTERNATIONAL') &&
    vientDOpenStreetMap(i)
  )
}

/**
 * Les points du tracé. Les longitudes seules écartent presque tout sans écrire
 * de chaîne : 833 ms sur le GR 6 sans elles (mesuré le 30/12 au bureau).
 */
interface Points {
  longitudes: Set<number>
  tous: Set<string>
}

function touche(ways: readonly TrailWay[], points: Points): boolean {
  return ways.some((way) =>
    way.coords.some(
      ([lon, lat]) =>
        points.longitudes.has(lon) && points.tous.has(`${String(lon)},${String(lat)}`),
    ),
  )
}

/**
 * Les candidats d'une nuit : une fois chacun, dans la première zone qui le
 * porte, les GR d'abord puis les plus longs — l'ordre dans lequel le budget
 * les écrit.
 */
export function candidatsDItineraires(zones: Iterable<readonly Itinerary[]>): Candidat[] {
  const lus = new Map<number, { candidat: Candidat; gr: boolean; metres: number }>()
  for (const zone of zones) {
    for (const itineraire of zone) {
      if (lus.has(itineraire.osmRelationId)) continue
      const faits = faitsDItineraire(itineraire, zone)
      if (!faits) continue
      lus.set(itineraire.osmRelationId, {
        candidat: {
          cle: String(itineraire.osmRelationId),
          faits,
          sources: ['© les contributeurs d’OpenStreetMap (ODbL)'],
        },
        gr: itineraire.network === 'GR',
        metres: itineraire.totalMeters,
      })
    }
  }
  return [...lus.values()]
    .sort((a, b) => Number(b.gr) - Number(a.gr) || b.metres - a.metres)
    .map(({ candidat }) => candidat)
}

/**
 * Le texte à montrer sur la fiche, ou `null`. Comme pour une zone, les faits
 * doivent être **les mêmes** : un nom de GR croisé qui a disparu ne se voit pas
 * dans les nombres. Un itinéraire à cheval sur deux zones, ouvert dans l'autre,
 * n'a pas les mêmes voisins : son texte se tait.
 */
export function texteDItineraireAAfficher(
  fichier: unknown,
  itineraire: Itinerary,
  zone: readonly Itinerary[],
): { texte: string; sources: string[] } | null {
  if (fichier === null || typeof fichier !== 'object') return null
  const cle = String(itineraire.osmRelationId)
  if (!Object.hasOwn(fichier, cle)) return null
  const entree = (fichier as Record<string, unknown>)[cle]
  const faits = faitsDItineraire(itineraire, zone)
  const ecritsSur = (entree as { faits?: unknown } | null)?.faits
  if (!faits || jsonStable(ecritsSur) !== jsonStable(faits)) return null
  return texteAMontrer(entree, cle, faits)
}
