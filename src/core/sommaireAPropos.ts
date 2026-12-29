/**
 * Les sections d'« À propos », dans l'ordre où on les lit (#768).
 *
 * Une seule table pour le sommaire, les titres et les liens « ? » : un titre
 * récrit à un endroit ne peut pas laisser le sommaire en arrière (§4ter).
 */
export const SECTIONS_A_PROPOS = {
  local: 'Vos sorties restent chez vous',
  compteur: 'Ce qui est sorti d’ici depuis l’ouverture',
  sortant: 'Ce qui sort de votre appareil, et pour qui',
  licences: 'Données et licences',
  reseaux: 'GR, GR de Pays, PR : qu’est-ce que c’est\u00a0?',
  marques: 'Marques',
  prudence: 'Prudence sur les sentiers',
  calcul: 'Comment est calculée la progression\u00a0?',
} as const

export type SectionAPropos = keyof typeof SECTIONS_A_PROPOS

export const CLES_A_PROPOS = Object.keys(SECTIONS_A_PROPOS) as SectionAPropos[]
