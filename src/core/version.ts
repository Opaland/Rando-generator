/**
 * La version affichée et ce qu'elle apporte, en trois points écrits pour
 * quelqu'un qui randonne. Réécrits à chaque release ; `version.test.ts`
 * tient le numéro d'accord avec `package.json`.
 */
export const VERSION = '1.6.0'

export const NOUVEAUTES = [
  'Le tableau de bord se lit sur une période : cette année, l’année passée ou deux dates.',
  'La fiche donne la largeur du chemin au plus étroit, quand OpenStreetMap la connaît.',
  'Un fichier GPX, FIT ou TCX d’un autre sport attend votre avis avant de compter.',
] as const
