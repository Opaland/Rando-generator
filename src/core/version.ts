/**
 * La version affichée et ce qu'elle apporte, en trois points écrits pour
 * quelqu'un qui randonne. Réécrits à chaque release ; `version.test.ts`
 * tient le numéro d'accord avec `package.json`.
 */
export const VERSION = '1.2.0'

export const NOUVEAUTES = [
  'La carte dit quand des GR sont masqués, et les affiche d’un toucher.',
  'La fiche d’un itinéraire donne votre plus long morceau d’un seul tenant, et combien de trous il reste.',
  'On peut tracer un itinéraire au clavier : les flèches déplacent la carte, Entrée pose une étape.',
] as const
