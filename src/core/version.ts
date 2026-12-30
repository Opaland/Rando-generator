/**
 * La version affichée et ce qu'elle apporte, en trois points écrits pour
 * quelqu'un qui randonne. Réécrits à chaque release ; `version.test.ts`
 * tient le numéro d'accord avec `package.json`.
 */
export const VERSION = '1.9.0'

export const NOUVEAUTES = [
  'Le tableau de bord se lit sur une période : cette année, l’année passée ou deux dates.',
  'Tracer un itinéraire par un tronçon marqué fermé dans OpenStreetMap vous prévient.',
  'Le fichier de ce qu’il reste à marcher prévient des tronçons marqués fermés.',
] as const
