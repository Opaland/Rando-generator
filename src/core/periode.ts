import { dateAffichee, instantDe, jourLocal } from './valeurLue.ts'
import type { Track } from './types.ts'

/**
 * La progression sur une période (#803) : « cette année », « l'an dernier »,
 * ou deux dates. Le tableau de bord recompte alors avec les seules sorties
 * de la période.
 *
 * Une période se lit en **jours locaux**, comme l'historique (#565) : une
 * sortie du 1ᵉʳ janvier à 7 h à Nouméa est de la nouvelle année.
 */
export type GenreDePeriode = 'toujours' | 'annee' | 'annee-passee' | 'dates'

export interface Periode {
  genre: GenreDePeriode
  /** « AAAA-MM-JJ », lues seulement quand `genre` vaut `dates`. Vide : ouverte. */
  du: string
  au: string
}

export const TOUJOURS: Periode = { genre: 'toujours', du: '', au: '' }

/** Du premier au dernier jour, compris ; `null` : pas de borne de ce côté. */
export interface Bornes {
  du: string | null
  au: string | null
}

const jourOuRien = (jour: string): string | null =>
  instantDe(jour) === null ? null : jour

/** Les bornes d'une période, ou `null` quand elle ne borne rien. */
export function bornesDe(periode: Periode, maintenant: Date): Bornes | null {
  if (periode.genre === 'toujours') return null
  if (periode.genre === 'dates') {
    const bornes = { du: jourOuRien(periode.du), au: jourOuRien(periode.au) }
    return bornes.du === null && bornes.au === null ? null : bornes
  }
  const annee = String(
    maintenant.getFullYear() - (periode.genre === 'annee-passee' ? 1 : 0),
  )
  return { du: `${annee}-01-01`, au: `${annee}-12-31` }
}

/** Deux dates dans le désordre : à dire, plutôt qu'à lire comme « aucune sortie ». */
export function bornesInversees({ du, au }: Bornes): boolean {
  return du !== null && au !== null && du > au
}

/** Sans date, on ne sait pas : ni dedans, ni dehors — `null`. */
function dansLaPeriode(date: string | null, { du, au }: Bornes): boolean | null {
  const instant = instantDe(date)
  if (instant === null) return null
  // « AAAA-MM-JJ » se compare comme du texte.
  const jour = jourLocal(instant)
  return (du === null || jour >= du) && (au === null || jour <= au)
}

/**
 * Ce qui tombe dans la période, et combien n'a pas de date.
 *
 * Une sortie sans date ne compte dans aucune période, et le compte est rendu
 * pour qu'on le dise : la taire ferait un chiffre trop bas sans explication.
 */
export function garderLaPeriode<T extends Pick<Track, 'date'>>(
  objets: readonly T[],
  bornes: Bornes,
): { gardes: T[]; sansDate: number } {
  const gardes: T[] = []
  let sansDate = 0
  for (const objet of objets) {
    const dedans = dansLaPeriode(objet.date, bornes)
    if (dedans === null) sansDate += 1
    else if (dedans) gardes.push(objet)
  }
  return { gardes, sansDate }
}

/** « en 2026 », « du 01/04/2026 au 30/09/2026 », « depuis le … », « jusqu’au … ». */
export function libelleDesBornes({ du, au }: Bornes): string {
  const annee = du?.slice(0, 4)
  if (annee && du === `${annee}-01-01` && au === `${annee}-12-31`) return `en ${annee}`
  if (du !== null && au !== null) {
    return `du ${dateAffichee(du) ?? du} au ${dateAffichee(au) ?? au}`
  }
  if (du !== null) return `depuis le ${dateAffichee(du) ?? du}`
  return `jusqu’au ${dateAffichee(au) ?? ''}`
}

/** Ce que la période laisse de côté faute de date, ou `null` s'il n'y a rien. */
export function phraseSansDate(sorties: number, coches: number): string | null {
  const morceaux = [
    sorties > 0 && `${String(sorties)} sortie${sorties > 1 ? 's' : ''}`,
    coches > 0 &&
      `${String(coches)} itinéraire${coches > 1 ? 's' : ''} coché${coches > 1 ? 's' : ''} à la main`,
  ].filter((m) => m !== false)
  if (morceaux.length === 0) return null
  const pluriel = sorties + coches > 1
  return `Sans date, ${morceaux.join(' et ')} ne compte${pluriel ? 'nt' : ''} dans aucune période.`
}
