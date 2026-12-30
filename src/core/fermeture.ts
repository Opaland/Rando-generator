import { clefDePas } from './routing.ts'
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

/**
 * Les chemins fermés qu'un tracé emprunte (#1121), par identifiant.
 *
 * Le routage ne rend que des points : l'information se retrouve en comparant
 * les pas du tracé à ceux des chemins fermés, par la clé du graphe. Croiser
 * un chemin fermé n'est pas l'emprunter. On prévient sans contourner :
 * l'étiquette peut être périmée.
 */
export function fermesSurLeTrace(
  trace: readonly LonLat[],
  itineraires: readonly Itinerary[],
): number[] {
  const pas = new Set<string>()
  for (let i = 1; i < trace.length; i++) {
    const a = trace[i - 1] as LonLat
    const b = trace[i] as LonLat
    pas.add(clefDePas(a, b)).add(clefDePas(b, a))
  }
  const empruntes = itineraires
    .flatMap(cheminsFermes)
    .filter(({ coords }) =>
      coords.some((b, i) => i > 0 && pas.has(clefDePas(coords[i - 1] as LonLat, b))),
    )
  return [...new Set(empruntes.map((way) => way.osmWayId))]
}

/** « 1 tronçon marqué fermé », « 3 tronçons marqués fermés ». */
export function compteDeFermes(combien: number): string {
  return combien === 1
    ? '1 tronçon marqué fermé'
    : `${String(combien)} tronçons marqués fermés`
}
