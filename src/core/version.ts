/**
 * La version affichée et ce qu'elle apporte, en trois points écrits pour
 * quelqu'un qui randonne. Réécrits à chaque release ; `version.test.ts`
 * tient le numéro d'accord avec `package.json`.
 */
export const VERSION = '1.6.0'

export const NOUVEAUTES = [
  'Un tronçon marqué fermé dans OpenStreetMap est barré sur la carte et annoncé sur la fiche, avec sa date.',
  '« Prochaine sortie » et vos objectifs préviennent quand ils passent par un tronçon marqué fermé.',
  'Beaucoup de fermetures manquent dans OpenStreetMap : la fiche le rappelle, avertissement ou non.',
] as const
