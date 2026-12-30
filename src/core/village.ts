import { formatAnciennete } from '../lib/format.ts'
import { distanceMeters, distanceToSegmentMeters } from './geo.ts'
import { metresDeChemin, type Interruption } from './mapdata.ts'
import { detailsOf, trimmed } from './poi.ts'
import type { LonLat, PoiDetails } from './types.ts'

/**
 * Ce qu'il y a au village (#285) : ravitaillement, repas, lit, mairie,
 * dépannage — le long d'un itinéraire, rangé par village.
 *
 * À part des points d'intérêt (`poi.ts`), et demandé d'un geste : ces points
 * ne se peignent pas sur la carte, ne décident d'aucune étape, et la requête
 * ne part pas à chaque fiche ouverte.
 *
 * OpenStreetMap ne dit pas si un commerce est ouvert. Rien ici ne le calcule :
 * l'horaire annoncé, le téléphone et la date du relevé laissent juger.
 */
export type GenreDeService = 'ravitaillement' | 'repas' | 'lit' | 'mairie' | 'depannage'

/** L'ordre d'affichage : ce qui manque le plus à qui arrive à pied, d'abord. */
export const GENRES_DE_SERVICE: readonly GenreDeService[] = [
  'ravitaillement',
  'lit',
  'repas',
  'mairie',
  'depannage',
]

/**
 * Jusqu'où un service est au bord du chemin, en mètres et à vol d'oiseau.
 *
 * Tranché au jugement (§2, présentation) : un kilomètre, un quart d'heure à
 * pied. C'est le double de ce que la fiche garde pour un point d'eau — on
 * descend au village pour faire ses courses, pas pour une fontaine. Écartés :
 * 500 m, qui coupe un bourg en deux ; 2 km, une heure aller-retour.
 */
export const ECART_AU_VILLAGE_METRES = 1_000

/** Un service appartient au village dont le centre est à moins de 3 km (au jugement). */
const RAYON_D_UN_VILLAGE_METRES = 3_000

/** Le plafond de chaque liste demandée ; atteint, la fiche dit qu'il en manque. */
export const MAX_SERVICES = 400

/** Combien de points du tracé la requête porte au plus. */
const POINTS_DE_REQUETE = 400
const PAS_MINIMAL_METRES = 250

const COMMERCES = ['convenience', 'supermarket', 'general', 'bakery', 'butcher', 'greengrocer']
const TABLES = ['restaurant', 'cafe', 'bar', 'pub', 'fast_food']
// `hostel`, `alpine_hut` et `wilderness_hut` sont déjà dans les points d'intérêt.
const LITS = ['hotel', 'motel', 'guest_house', 'chalet', 'apartment', 'camp_site']
const DEPANNAGES = ['pharmacy', 'post_office', 'fuel']

/** Ce que la ligne écrit pour chaque valeur d'OpenStreetMap. */
const NATURES: Readonly<Record<string, string>> = {
  convenience: 'Épicerie',
  supermarket: 'Supermarché',
  general: 'Épicerie-bazar',
  bakery: 'Boulangerie',
  butcher: 'Boucherie',
  greengrocer: 'Primeur',
  restaurant: 'Restaurant',
  cafe: 'Café',
  bar: 'Bar',
  pub: 'Bar',
  fast_food: 'Restauration rapide',
  hotel: 'Hôtel',
  motel: 'Hôtel',
  guest_house: 'Chambre d’hôtes',
  chalet: 'Location',
  apartment: 'Location',
  camp_site: 'Camping',
  townhall: 'Mairie',
  pharmacy: 'Pharmacie',
  post_office: 'La Poste',
  fuel: 'Station-service',
}

export interface ServiceDeVillage {
  id: string
  genre: GenreDeService
  /** « Boulangerie », « Hôtel »… */
  nature: string
  nom: string | null
  lon: number
  lat: number
  ecartMetres: number
  details: PoiDetails
}

export interface Village {
  /** `null` : aucun village connu à proximité de ces services. */
  nom: string | null
  /**
   * Le point du tracé le plus proche d'un de ses services, en mètres de chemin
   * depuis le départ, sauts non comptés : l'unité des étapes de la même fiche.
   */
  metresLeLongDuTrace: number
  ecartMetres: number
  services: ServiceDeVillage[]
}

export interface Villages {
  villages: Village[]
  /** Les genres dont la liste a atteint son plafond : il en manque. */
  coupes: GenreDeService[]
  /** Overpass s'est arrêté en route : ce qui est là est vrai, pas complet. */
  interrompu?: true
}

/** Un relevé gardé sur l'appareil pour le jour sans réseau (#1135). */
export interface ReleveDesVillages extends Villages {
  /** Instant ISO de la réponse d'Overpass. */
  releveLe: string
}

/** Le tracé éclairci, et le rayon qui rattrape ce que l'éclaircie écarte. */
function jalons(trace: LonLat[]): { points: LonLat[]; rayon: number } {
  let longueur = 0
  for (let i = 1; i < trace.length; i++) {
    longueur += distanceMeters(trace[i - 1] as LonLat, trace[i] as LonLat)
  }
  const pas = Math.max(PAS_MINIMAL_METRES, longueur / POINTS_DE_REQUETE)
  const points: LonLat[] = []
  let depuis = Infinity
  let precedent: LonLat | undefined
  for (const point of trace) {
    if (precedent) depuis += distanceMeters(precedent, point)
    if (depuis >= pas) {
      points.push(point)
      depuis = 0
    }
    precedent = point
  }
  const dernier = trace.at(-1)
  if (dernier && dernier !== points.at(-1)) points.push(dernier)
  // Entre deux jalons, le tracé s'écarte de leur corde d'un demi-pas au plus.
  return { points, rayon: Math.ceil(ECART_AU_VILLAGE_METRES + pas / 2) }
}

export function requeteDesVillages(trace: LonLat[]): string {
  if (trace.length === 0) throw new Error('Impossible de chercher un village sans tracé.')
  const { points, rayon } = jalons(trace)
  const ligne = points.map(([lon, lat]) => `${lat.toFixed(5)},${lon.toFixed(5)}`).join(',')
  const autour = (metres: number) => `(around:${String(metres)},${ligne})`
  const parmi = (cle: string, valeurs: string[]) =>
    `nwr["${cle}"~"^(${valeurs.join('|')})$"]${autour(rayon)};`
  // Une liste par famille, chacune avec son plafond : les restaurants d'une
  // ville ne doivent pas prendre la place de l'épicerie du village suivant.
  const listes = [
    parmi('shop', COMMERCES),
    parmi('tourism', LITS),
    parmi('amenity', TABLES),
    parmi('amenity', ['townhall']),
    parmi('amenity', DEPANNAGES),
  ].map((filtre) => `${filtre}\nout meta center ${String(MAX_SERVICES)};`)
  return `[out:json][timeout:60];
${listes.join('\n')}
node["place"~"^(city|town|village)$"]${autour(rayon + RAYON_D_UN_VILLAGE_METRES)};
out ${String(MAX_SERVICES)};`
}

function classer(tags: Record<string, string>): { genre: GenreDeService; nature: string } | null {
  const essais: [string | undefined, string[], GenreDeService][] = [
    [tags.shop, COMMERCES, 'ravitaillement'],
    [tags.tourism, LITS, 'lit'],
    [tags.amenity, TABLES, 'repas'],
    [tags.amenity, ['townhall'], 'mairie'],
    [tags.amenity, DEPANNAGES, 'depannage'],
  ]
  for (const [valeur, connues, genre] of essais) {
    if (valeur !== undefined && connues.includes(valeur)) {
      return { genre, nature: NATURES[valeur] ?? valeur }
    }
  }
  return null
}

/** Au-delà, un segment ne peut pas être à moins de `ECART_AU_VILLAGE_METRES` : 2 km, en degrés. */
const LOIN_EN_LATITUDE = 0.018

/** Écarte sans calcul un segment trop au nord ou trop au sud. */
function estLoin(point: LonLat, a: LonLat, b: LonLat): boolean {
  return (
    Math.min(a[1], b[1]) - point[1] > LOIN_EN_LATITUDE ||
    point[1] - Math.max(a[1], b[1]) > LOIN_EN_LATITUDE
  )
}

/** L'écart au tracé, et où l'on en est quand on y passe. `null` au-delà du rayon. */
function situer(
  point: LonLat,
  trace: LonLat[],
  cumul: number[],
): { ecartMetres: number; metresLeLongDuTrace: number } | null {
  let ecartMetres = Infinity
  let metresLeLongDuTrace = 0
  for (let i = 1; i < trace.length; i++) {
    const a = trace[i - 1] as LonLat
    const b = trace[i] as LonLat
    if (estLoin(point, a, b)) continue
    const d = distanceToSegmentMeters(point, a, b)
    if (d < ecartMetres) {
      ecartMetres = d
      const versB = distanceMeters(point, b) < distanceMeters(point, a)
      metresLeLongDuTrace = cumul[versB ? i : i - 1] ?? 0
    }
  }
  return ecartMetres <= ECART_AU_VILLAGE_METRES ? { ecartMetres, metresLeLongDuTrace } : null
}

interface ElementOverpass {
  type: string
  id: number
  lat?: number
  lon?: number
  center?: { lat?: number; lon?: number }
  tags?: Record<string, string>
  timestamp?: string
}

/** La distance de l'axe à chaque point du tracé. */
function cumulDe(trace: LonLat[]): number[] {
  const cumul = [0]
  for (let i = 1; i < trace.length; i++) {
    cumul.push((cumul[i - 1] ?? 0) + distanceMeters(trace[i - 1] as LonLat, trace[i] as LonLat))
  }
  return cumul
}

export function lireLesVillages(
  reponse: unknown,
  trace: LonLat[],
  interruptions: readonly Interruption[] = [],
): Villages {
  const elements = (reponse as { elements?: ElementOverpass[] } | null)?.elements
  if (!Array.isArray(elements)) return { villages: [], coupes: [] }

  const cumul = cumulDe(trace).map((metres) => metresDeChemin(metres, interruptions))

  const centres: { nom: string; point: LonLat }[] = []
  const services = new Map<string, ServiceDeVillage & { metresLeLongDuTrace: number }>()
  const recus = new Map<GenreDeService, number>()
  for (const element of elements) {
    const lat = element.lat ?? element.center?.lat
    const lon = element.lon ?? element.center?.lon
    if (typeof lat !== 'number' || typeof lon !== 'number') continue
    const tags = element.tags ?? {}
    const nom = trimmed(tags.name)
    const classe = classer(tags)
    if (!classe) {
      if (tags.place !== undefined && nom) centres.push({ nom, point: [lon, lat] })
      continue
    }
    recus.set(classe.genre, (recus.get(classe.genre) ?? 0) + 1)
    const place = situer([lon, lat], trace, cumul)
    if (!place) continue
    const id = `${element.type}/${String(element.id)}`
    services.set(id, {
      id,
      ...classe,
      nom,
      lon,
      lat,
      details: detailsOf(tags, element.timestamp),
      ...place,
    })
  }

  const villages = new Map<string | null, Village>()
  for (const { metresLeLongDuTrace, ...service } of services.values()) {
    let nom: string | null = null
    let distance = RAYON_D_UN_VILLAGE_METRES
    for (const centre of centres) {
      const d = distanceMeters([service.lon, service.lat], centre.point)
      if (d <= distance) {
        distance = d
        nom = centre.nom
      }
    }
    const village = villages.get(nom)
    if (!village) {
      villages.set(nom, {
        nom,
        metresLeLongDuTrace,
        ecartMetres: service.ecartMetres,
        services: [service],
      })
      continue
    }
    village.services.push(service)
    if (service.ecartMetres < village.ecartMetres) {
      village.ecartMetres = service.ecartMetres
      village.metresLeLongDuTrace = metresLeLongDuTrace
    }
  }
  for (const village of villages.values()) {
    village.services.sort(
      (a, b) =>
        GENRES_DE_SERVICE.indexOf(a.genre) - GENRES_DE_SERVICE.indexOf(b.genre) ||
        a.ecartMetres - b.ecartMetres,
    )
  }
  return {
    // Ce qui n'a pas de village ferme la marche : il est épars.
    villages: [...villages.values()].sort(
      (a, b) =>
        Number(a.nom === null) - Number(b.nom === null) ||
        a.metresLeLongDuTrace - b.metresLeLongDuTrace,
    ),
    coupes: GENRES_DE_SERVICE.filter((genre) => (recus.get(genre) ?? 0) >= MAX_SERVICES),
    ...((reponse as { remark?: unknown }).remark !== undefined && { interrompu: true as const }),
  }
}

/** Où se ravitailler sur une étape. */
export interface RavitaillementDEtape {
  villages: string[]
  /** Un commerce au bord de l'étape, loin de tout village connu. */
  horsVillage: boolean
}

/**
 * Ce qui ravitaille le long de chaque étape (#1135) : les commerces à moins de
 * `ECART_AU_VILLAGE_METRES` d'elle.
 *
 * Mesuré contre le tracé de l'étape, et non par la place du village sur
 * l'itinéraire : une boucle repasse par son départ, et un village à cheval sur
 * une coupure sert les deux étapes. Aucune coupure ne bouge : les caler sur les
 * commerces changerait ce qui est calculé (§2).
 */
export function ravitaillementParEtape(
  { villages }: Villages,
  trace: LonLat[],
  interruptions: readonly Interruption[],
  etapes: readonly { startMeters: number; endMeters: number }[],
): RavitaillementDEtape[] {
  const axe = cumulDe(trace)
  const cumul = axe.map((metres) => metresDeChemin(metres, interruptions))
  const morceaux = etapes.map(({ startMeters, endMeters }) => {
    const segments: [LonLat, LonLat][] = []
    for (let i = 1; i < trace.length; i++) {
      const debut = cumul[i - 1] ?? 0
      const fin = cumul[i] ?? 0
      // Un saut entre deux morceaux ne fait pas avancer : on ne le marche pas.
      // À la moitié près, et non à zéro : la soustraction laisse un reste.
      const saute = fin - debut < ((axe[i] ?? 0) - (axe[i - 1] ?? 0)) / 2
      if (!saute && debut < endMeters && fin > startMeters) {
        segments.push([trace[i - 1] as LonLat, trace[i] as LonLat])
      }
    }
    return segments
  })
  return morceaux.map((segments) => {
    const servis = villages.filter(({ services }) =>
      services.some(
        ({ genre, lon, lat }) =>
          genre === 'ravitaillement' &&
          segments.some(
            ([a, b]) =>
              !estLoin([lon, lat], a, b) &&
              distanceToSegmentMeters([lon, lat], a, b) <= ECART_AU_VILLAGE_METRES,
          ),
      ),
    )
    return {
      villages: servis.flatMap(({ nom }) => (nom === null ? [] : [nom])),
      horsVillage: servis.some(({ nom }) => nom === null),
    }
  })
}

/** Villages nommés sur la ligne d'une étape ; les autres sont comptés. Jugement (§2). */
const VILLAGES_NOMMES = 3

/** Ce que la ligne de l'étape en dit. « Connu » : OpenStreetMap n'a pas tout. */
export function phraseDeRavitaillement(
  { villages, horsVillage }: RavitaillementDEtape,
  listeCoupee: boolean,
): string {
  if (villages.length > 0) {
    const reste = villages.length - VILLAGES_NOMMES
    const autres = reste > 0 ? ` et ${String(reste)} ${reste > 1 ? 'autres' : 'autre'}` : ''
    return `Ravitaillement : ${villages.slice(0, VILLAGES_NOMMES).join(', ')}${autres}`
  }
  if (horsVillage) return 'Ravitaillement hors d’un village connu'
  // Une liste coupée ne permet pas de conclure à l'absence.
  return listeCoupee ? 'Ravitaillement : relevé incomplet' : 'Aucun ravitaillement connu'
}

/** De quand date un relevé gardé, et ce que ça change. */
export function mentionDuReleve(releveLe: string, maintenant: Date): string {
  const pris = new Date(releveLe)
  const jours = Math.round((maintenant.getTime() - pris.getTime()) / 86_400_000)
  return `Relevé gardé sur cet appareil le ${pris.toLocaleDateString('fr-FR')} (${formatAnciennete(jours)}). Un commerce a pu fermer depuis.`
}
