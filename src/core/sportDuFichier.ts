import { sportAutreQuAPied } from './activitesStrava.ts'

/**
 * Le sport qu'un fichier déposé seul déclare (#910) : le `<type>` d'un GPX,
 * le `sport` d'un FIT, l'attribut `Sport` d'un TCX.
 *
 * Même règle que pour l'export Strava (`sportAutreQuAPied`) : on ne retient
 * que la roue, l'eau et la glisse de station, le reste passe. Une seule
 * différence : l'export écarte sans demander, un fichier choisi à la main est
 * mis de côté, et la personne tranche.
 */

/** Les numéros du type `sport` du profil FIT qu'on sait n'être pas à pied. */
const SPORTS_FIT: Record<number, string> = {
  2: 'Vélo',
  5: 'Natation',
  13: 'Ski alpin',
  14: 'Snowboard',
  15: 'Aviron',
  19: 'Paddle',
  21: 'Vélo électrique',
  25: 'Golf',
  30: 'Roller',
  32: 'Voile',
  37: 'Paddle',
  38: 'Surf',
  41: 'Kayak',
  43: 'Windsurf',
  44: 'Kitesurf',
}

export function nomDuSportFit(numero: number): string {
  return SPORTS_FIT[numero] ?? `sport ${String(numero)}`
}

/** Ce que Garmin et Strava écrivent en anglais dans un GPX ou un TCX. */
const EN_FRANCAIS: Record<string, string> = {
  biking: 'Vélo',
  cycling: 'Vélo',
  ride: 'Vélo',
  'road biking': 'Vélo',
  'mountain biking': 'VTT',
  swimming: 'Natation',
}

/**
 * Le sport à annoncer, ou `null` si rien ne dit que ce n'était pas à pied.
 *
 * Un fichier qui porte plusieurs sports n'est retenu que si **aucun** n'est à
 * pied : un raid vélo et marche garde sa marche.
 */
export function autreSportDe(sports: readonly string[]): string | null {
  const [premier] = sports
  if (premier === undefined || !sports.every(sportAutreQuAPied)) return null
  const propre = premier.trim().replaceAll('_', ' ')
  return EN_FRANCAIS[propre.toLowerCase()] ?? propre
}
