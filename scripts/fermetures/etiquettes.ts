/*
  Ce qu'OpenStreetMap dit d'une fermeture sur un chemin (#1100).

  `access` vaut pour tout le monde ; `foot` parle des piétons et l'emporte :
  un `access=no` avec `foot=designated` est ouvert à pied (hiérarchie du wiki,
  « Key:access »). Une condition (`foot:conditional`) n'est pas une fermeture :
  elle dit « parfois », et ne se compte qu'à part.
*/

type Etiquettes = Record<string, string | undefined>

export interface Chemin {
  type: string
  id: number
  tags?: Etiquettes
  center?: { lat: number; lon: number }
}

export interface Releve {
  total: number
  parEtiquette: Record<string, Chemin[]>
  fermes: Chemin[]
  fermesDates: number
}

/** Les valeurs de `foot` qui laissent passer malgré un `access` fermé. */
const PASSE_A_PIED = new Set<string | undefined>(['yes', 'designated', 'permissive', 'destination', 'official'])

/** Chaque étiquette relevée, indépendamment des autres : un chemin peut en porter plusieurs. */
const ETIQUETTES: Record<string, (t: Etiquettes) => boolean> = {
  'foot=no': (t) => t.foot === 'no',
  'foot=private': (t) => t.foot === 'private',
  'access=no': (t) => t.access === 'no',
  'access=no, sans foot qui l’annule': (t) => t.access === 'no' && !PASSE_A_PIED.has(t.foot),
  'access=private': (t) => t.access === 'private',
  'access=private, sans foot qui l’annule': (t) => t.access === 'private' && !PASSE_A_PIED.has(t.foot),
  'highway=construction': (t) => t.highway === 'construction',
  'abandoned:highway': (t) => t['abandoned:highway'] !== undefined,
  'disused:highway': (t) => t['disused:highway'] !== undefined,
  'access:conditional': (t) => t['access:conditional'] !== undefined,
  'foot:conditional': (t) => t['foot:conditional'] !== undefined,
}

/** Là où l'on marche : ailleurs, `foot=no` ou `access=no` parle de la chaussée. */
const CHEMINS_A_PIED = new Set<string | undefined>(['path', 'footway', 'track', 'steps', 'bridleway'])

/** Une circulation permise : l'`access=no` ne visait alors pas les marcheurs. */
const D_AUTRES_PASSENT = ['motor_vehicle', 'bicycle', 'psv', 'horse']

/**
 * Fermé à pied : la règle retenue après relecture des chemins un à un le
 * 29/12 (docs/MESURE_FERMETURES_29_12.md dit ce qui est écarté, et pourquoi).
 */
export function estFermeAPied(t: Etiquettes): boolean {
  if (PASSE_A_PIED.has(t.foot)) return false
  if (t.highway === 'construction') return true
  if (!CHEMINS_A_PIED.has(t.highway)) return false
  if (t.foot === 'no') return true
  return t.access === 'no' && !D_AUTRES_PASSENT.some((k) => ['yes', 'designated', 'destination'].includes(t[k] ?? ''))
}

/**
 * Le relevé d'une réponse d'Overpass, ou `null` si elle n'en est pas une : une
 * réponse absente ou interrompue ne vaut jamais zéro fermeture.
 */
export function releve(
  reponse: { elements?: Chemin[]; remark?: string } | null,
): Releve | null {
  if (!Array.isArray(reponse?.elements) || reponse.remark !== undefined) return null
  const chemins = reponse.elements.filter((e) => e.type === 'way')
  if (chemins.length === 0) return null
  const parEtiquette: Record<string, Chemin[]> = {}
  for (const [nom, porte] of Object.entries(ETIQUETTES)) {
    parEtiquette[nom] = chemins.filter((c) => porte(c.tags ?? {}))
  }
  const fermes = chemins.filter((c) => estFermeAPied(c.tags ?? {}))
  return {
    total: chemins.length,
    parEtiquette,
    fermes,
    fermesDates: fermes.filter((c) => c.tags?.check_date !== undefined).length,
  }
}
