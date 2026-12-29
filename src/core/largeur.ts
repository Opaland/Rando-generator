import { polylineLengthMeters } from './sampling.ts'
import type { Itinerary } from './types.ts'

/**
 * La largeur du chemin, telle qu'OpenStreetMap la donne (#1115).
 *
 * Mesuré le 29/12 (`docs/MESURE_LARGEURS_29_12.md`) : `width` ne couvre que
 * 4 à 15 % de la longueur des itinéraires. Trop peu pour un filtre, assez
 * pour dire à Nadia, avec un fauteuil, qu'un passage connu fait 80 cm. La
 * part inconnue est donc toujours dite avec le chiffre, et jamais le mot
 * « accessible » : un chemin sans largeur n'est pas un chemin large.
 *
 * `est_width` n'est pas lu : 0 à 1,3 % de la longueur, et ce n'est qu'une
 * estimation.
 */

/**
 * Une largeur en mètres, ou `null` si elle ne se lit pas sans deviner.
 *
 * OSM compte en mètres par défaut. « 1.5 m » se lit ; « 3'6" », « 2-3 » ou
 * « <1 » non : une valeur mal lue ferait renoncer, ou s'engager, pour rien.
 *
 * Hors de 10 cm à 30 m, rien non plus : « 80 » est presque sûrement en
 * centimètres, et aucun chemin ne fait 80 m de large. Les deux bornes sont
 * tranchées au jugement (§2) ; elles écartent une faute de saisie, elles ne
 * classent aucun chemin.
 */
const PLAUSIBLE = { min: 0.1, max: 30 } as const

export function largeurLue(valeur: string | undefined): number | null {
  const lu = /^(\d+(?:[.,]\d+)?)\s*m?$/.exec(valeur?.trim() ?? '')
  const metres = Number((lu?.[1] ?? '').replace(',', '.'))
  return lu && metres >= PLAUSIBLE.min && metres <= PLAUSIBLE.max ? metres : null
}

interface Largeur {
  /** La plus petite largeur connue ; `null` quand aucune ne l'est. */
  minMetres: number | null
  /** Part de la longueur dont la largeur est connue, de 0 à 1. */
  partConnue: number
}

export function largeurDeLItineraire(itin: Pick<Itinerary, 'ways'>): Largeur {
  let total = 0
  let connue = 0
  let minMetres: number | null = null
  for (const way of itin.ways) {
    const longueur = polylineLengthMeters(way.coords)
    if (longueur <= 0) continue
    total += longueur
    const largeur = largeurLue(way.tags?.width)
    if (largeur === null) continue
    connue += longueur
    minMetres = minMetres === null ? largeur : Math.min(minMetres, largeur)
  }
  return { minMetres, partConnue: total > 0 ? connue / total : 0 }
}

/** Au centimètre près, comme OSM l'écrit : « 0,8 m », « 1,25 m ». */
const enMetres = (metres: number): string =>
  `${metres.toLocaleString('fr-FR', { maximumFractionDigits: 2 })} m`

/**
 * Connue, partielle, inconnue : trois phrases, jamais un verdict.
 *
 * « Inconnue » et non « non renseignée dans OpenStreetMap » : une zone gardée
 * sur l'appareil avant #1115 n'a pas retenu la largeur, et OSM peut la porter.
 */
export function phraseDeLargeur({ minMetres, partConnue }: Largeur): string {
  if (minMetres === null) {
    return 'Largeur inconnue. Cela ne veut pas dire que le chemin est large.'
  }
  // Arrondi vers le bas : « connue sur 100 % » ne se dit que si c'est vrai.
  const pct = Math.floor(partConnue * 100)
  if (partConnue > 0.999999) return `Largeur : ${enMetres(minMetres)} au plus étroit.`
  return (
    `Largeur connue sur ${pct === 0 ? 'moins de 1' : String(pct)} % du parcours : ` +
    `${enMetres(minMetres)} au plus étroit. Ailleurs, le chemin peut être plus étroit.`
  )
}
