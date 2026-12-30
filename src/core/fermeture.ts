import { distanceMeters } from './geo.ts'
import { vientDOpenStreetMap } from './provenance.ts'
import { clefDePas } from './routing.ts'
import { polylineLengthMeters } from './sampling.ts'
import type { Fermeture, Itinerary, LonLat, TrailWay } from './types.ts'

/**
 * Ce qu'OpenStreetMap dit d'une fermeture à pied sur un chemin (#1100, #1101).
 *
 * `access` vaut pour tout le monde ; `foot` parle des piétons et l'emporte :
 * un `access=no` avec `foot=designated` est ouvert à pied (hiérarchie du wiki,
 * « Key:access »). La liste vient d'une mesure relue chemin par chemin le
 * 29/12 : `docs/MESURE_FERMETURES_29_12.md` dit ce qui est écarté, et
 * pourquoi. `scripts/fermetures-de-gr.mjs` refait la mesure avec cette règle.
 */
type Etiquettes = Record<string, string | undefined>

/** Les valeurs de `foot` qui laissent passer malgré un `access` fermé. */
export const PASSE_A_PIED: ReadonlySet<string | undefined> = new Set([
  'yes',
  'designated',
  'permissive',
  'destination',
  'official',
])

/** Là où l'on marche : ailleurs, `foot=no` ou `access=no` parle de la chaussée. */
const CHEMINS_A_PIED: ReadonlySet<string | undefined> = new Set([
  'path',
  'footway',
  'track',
  'steps',
  'bridleway',
])

/** Une circulation permise : l'`access=no` ne visait alors pas les marcheurs. */
const D_AUTRES_PASSENT = ['motor_vehicle', 'bicycle', 'psv', 'horse']

/** Pourquoi le chemin est fermé à pied, ou `null` s'il ne l'est pas. */
export function motifDeFermeture(t: Etiquettes): Fermeture['motif'] | null {
  if (PASSE_A_PIED.has(t.foot)) return null
  if (t.highway === 'construction') return 'travaux'
  if (!CHEMINS_A_PIED.has(t.highway)) return null
  if (t.foot === 'no') return 'pied'
  if (t.access !== 'no') return null
  const unAutrePasse = D_AUTRES_PASSENT.some((k) =>
    ['yes', 'designated', 'destination'].includes(t[k] ?? ''),
  )
  return unAutrePasse ? null : 'acces'
}

/**
 * La fermeture d'un chemin et sa date, ou `undefined`.
 *
 * `check_date` d'abord : quelqu'un y a écrit le jour où il a vérifié. Sinon
 * l'horodatage du chemin, qui ne dit que sa dernière modification — d'où
 * `source`, pour que l'écran n'écrive jamais « fermé depuis le ». Un
 * `check_date` illisible, ou postérieur à la modification qui l'a écrit, est
 * une faute de frappe : on lit alors l'horodatage.
 */
export function fermetureDuChemin(
  tags: Etiquettes | undefined,
  horodatage?: string,
): Fermeture | undefined {
  const motif = motifDeFermeture(tags ?? {})
  if (motif === null) return undefined
  const modifieLe = horodatage?.slice(0, 10)
  const verifieLe = tags?.check_date?.trim()
  if (
    verifieLe !== undefined &&
    /^\d{4}-\d{2}-\d{2}$/.test(verifieLe) &&
    !Number.isNaN(Date.parse(verifieLe)) &&
    (modifieLe === undefined || verifieLe <= modifieLe)
  ) {
    return { motif, date: verifieLe, source: 'verification' }
  }
  return modifieLe === undefined ? { motif } : { motif, date: modifieLe, source: 'modification' }
}

/** Un chemin dont on sait qu'il est fermé. */
export type CheminFerme = TrailWay & { fermeture: Fermeture }

/** Les chemins fermés d'un itinéraire, dans son ordre. */
export function cheminsFermes(itineraire: Itinerary): CheminFerme[] {
  return itineraire.ways.filter((way): way is CheminFerme => way.fermeture !== undefined)
}

/** Les mêmes, par identifiant : pour demander si un tronçon proposé en est un. */
export function idsDesCheminsFermes(itineraire: Itinerary): ReadonlySet<number> {
  return new Set(cheminsFermes(itineraire).map((way) => way.osmWayId))
}

/** Ce qu'un tracé emprunte d'un chemin fermé. */
export interface FermetureEmpruntee {
  osmWayId: number
  fermeture: Fermeture
  /** La part empruntée, pas le chemin entier : on peut en sortir à mi-course. */
  metres: number
}

/** Les pas d'un tracé, dans les deux sens, par la clé du graphe de routage. */
function pasDe(morceaux: readonly (readonly LonLat[])[]): Set<string> {
  const pas = new Set<string>()
  for (const trace of morceaux) {
    for (let i = 1; i < trace.length; i++) {
      const a = trace[i - 1] as LonLat
      const b = trace[i] as LonLat
      pas.add(clefDePas(a, b)).add(clefDePas(b, a))
    }
  }
  return pas
}

/**
 * Les chemins fermés que des tracés empruntent (#1121, #1128).
 *
 * Le routage ne rend que des points : l'information se retrouve en comparant
 * les pas du tracé à ceux des chemins fermés, par la clé du graphe. Croiser
 * un chemin fermé n'est pas l'emprunter. On prévient sans contourner :
 * l'étiquette peut être périmée.
 */
export function fermeturesEmpruntees(
  morceaux: readonly (readonly LonLat[])[],
  itineraires: readonly Itinerary[],
): FermetureEmpruntee[] {
  const pas = pasDe(morceaux)
  const empruntees = new Map<number, FermetureEmpruntee>()
  for (const { osmWayId, coords, fermeture } of itineraires.flatMap(cheminsFermes)) {
    if (empruntees.has(osmWayId)) continue
    let metres = 0
    let emprunte = false
    for (let i = 1; i < coords.length; i++) {
      const a = coords[i - 1] as LonLat
      const b = coords[i] as LonLat
      if (!pas.has(clefDePas(a, b))) continue
      emprunte = true
      metres += distanceMeters(a, b)
    }
    if (emprunte) empruntees.set(osmWayId, { osmWayId, fermeture, metres })
  }
  return [...empruntees.values()]
}

/** Les mêmes pour le tracé en cours, par identifiant. */
export function fermesSurLeTrace(
  trace: readonly LonLat[],
  itineraires: readonly Itinerary[],
): number[] {
  return fermeturesEmpruntees([trace], itineraires).map((f) => f.osmWayId)
}

/** Dessiné dans l'application, et non venu d'un fichier déposé. */
export function estDessine(itineraire: Itinerary): boolean {
  return itineraire.network === 'PERSO' && itineraire.importe !== true
}

export interface EtatDesFermetures {
  fermes: FermetureEmpruntee[]
  /**
   * Faux pour un tracé dessiné dont une part ne suit aucun chemin
   * d'OpenStreetMap de la zone ouverte — dessiné ailleurs, ou le long d'un
   * fichier importé ou d'une boucle locale. On n'en sait rien, et se taire le
   * cacherait.
   */
  verifie: boolean
}

/**
 * Ce qu'on sait des fermetures d'un itinéraire (#1128).
 *
 * Un itinéraire tracé n'est enregistré que par ses points. Ses fermetures se
 * retrouvent contre la zone chargée au moment où on le regarde, et ne sont pas
 * figées à l'enregistrement : une fermeture levée cesse d'être dite.
 *
 * Un fichier déposé dont les points sont ceux d'OpenStreetMap (un export de
 * Sentiers) est prévenu aussi. Les autres ne le sont pas, et la fiche n'en dit
 * rien : aucune zone à ouvrir n'y changerait quelque chose.
 */
export function etatDesFermetures(
  itineraire: Itinerary,
  zone: readonly Itinerary[],
): EtatDesFermetures {
  if (itineraire.network !== 'PERSO') {
    const fermes = vientDOpenStreetMap(itineraire) ? cheminsFermes(itineraire) : []
    return {
      fermes: fermes.map(({ osmWayId, fermeture, coords }) => ({
        osmWayId,
        fermeture,
        metres: polylineLengthMeters(coords),
      })),
      verifie: true,
    }
  }
  const morceaux = itineraire.ways.map((way) => way.coords)
  return {
    fermes: fermeturesEmpruntees(morceaux, zone),
    verifie: !estDessine(itineraire) || tousConnus(morceaux, zone),
  }
}

/** Chaque pas du tracé est-il celui d'un chemin dont OpenStreetMap dit l'état ? */
function tousConnus(
  morceaux: readonly (readonly LonLat[])[],
  zone: readonly Itinerary[],
): boolean {
  const inconnus = pasDe(morceaux)
  for (const { ways } of zone.filter(vientDOpenStreetMap)) {
    for (const { coords } of ways) {
      if (inconnus.size === 0) return true
      for (let i = 1; i < coords.length; i++) {
        const a = coords[i - 1] as LonLat
        const b = coords[i] as LonLat
        inconnus.delete(clefDePas(a, b))
        inconnus.delete(clefDePas(b, a))
      }
    }
  }
  return inconnus.size === 0
}

/**
 * L'avertissement qu'un GPX porte avec lui (#1121), ou `undefined`. Le fichier
 * part sur une montre, où la fiche n'est plus là pour le dire.
 */
export function avertissementDeFermeture({
  fermes,
  verifie,
}: EtatDesFermetures): string | undefined {
  const phrases: string[] = []
  if (fermes.length > 0) {
    phrases.push(
      `Ce tracé passe par ${compteDeFermes(fermes.length)} dans OpenStreetMap. Renseignez-vous avant de partir : la situation a pu changer.`,
    )
  }
  if (!verifie) {
    phrases.push(
      'Fermetures non vérifiées sur une partie du tracé : elle ne suit aucun chemin d’OpenStreetMap dans la zone ouverte à l’export.',
    )
  }
  return phrases.length > 0 ? phrases.join(' ') : undefined
}

/** « 1 tronçon marqué fermé », « 3 tronçons marqués fermés ». */
export function compteDeFermes(combien: number): string {
  return combien === 1
    ? '1 tronçon marqué fermé'
    : `${String(combien)} tronçons marqués fermés`
}
