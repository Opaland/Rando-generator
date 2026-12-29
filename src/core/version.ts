/**
 * La version affichée et ce qu'elle apporte, en trois points écrits pour
 * quelqu'un qui randonne. Réécrits à chaque release ; `version.test.ts`
 * tient le numéro d'accord avec `package.json`.
 */
export const VERSION = '1.1.0'

export const NOUVEAUTES = [
  'Les chemins du Département du Pas-de-Calais s’ajoutent en fond de carte, sans ceux qu’il signale anciens ou refusés.',
  'Les pourcentages pèsent chaque chemin à sa vraie longueur : ils bougent tous une fois.',
  'Sur la carte, ce qui reste à marcher ressort mieux que les chemins en fond.',
] as const
