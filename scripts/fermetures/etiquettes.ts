/*
  Ce qu'OpenStreetMap dit d'une fermeture sur un chemin (#1100).

  La règle « fermé à pied » est celle de l'application (`src/core/fermeture.ts`) :
  ce fichier ne fait que compter, étiquette par étiquette.
  Une condition (`foot:conditional`) n'est pas une fermeture : elle dit « parfois », et ne se compte qu'à part.
*/
import { PASSE_A_PIED, motifDeFermeture } from '../../src/core/fermeture.ts'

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
  const fermes = chemins.filter((c) => motifDeFermeture(c.tags ?? {}) !== null)
  return {
    total: chemins.length,
    parEtiquette,
    fermes,
    fermesDates: fermes.filter((c) => c.tags?.check_date !== undefined).length,
  }
}
