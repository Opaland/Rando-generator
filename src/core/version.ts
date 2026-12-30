/**
 * La version affichée et ce qu'elle apporte, en trois points écrits pour
 * quelqu'un qui randonne. Réécrits à chaque release ; `version.test.ts`
 * tient le numéro d'accord avec `package.json`.
 */
export const VERSION = '1.11.1'

export const NOUVEAUTES = [
  'Sur un réseau lent, la carte et la première zone arrivent bien plus tôt.',
  'L’attente d’une grosse zone dit quelle part est déjà reçue.',
  'Cocher un réseau ne fige presque plus la carte d’une grosse zone.',
] as const
