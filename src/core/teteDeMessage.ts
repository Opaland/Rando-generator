/**
 * Le premier membre d'un message, celui qu'un avis écrit en gras (#1098).
 *
 * « Localisation refusée. Autorisez… » et « Position introuvable : le signal… »
 * disent déjà l'essentiel d'abord ; il n'y avait qu'à le montrer. Quand le
 * début est trop long pour cela, l'avis prend le mot par défaut et garde le
 * message entier. Rien du texte ne se perd : `tete + reste` le redonne.
 */

/** Deux lignes de téléphone en gras, au plus. Un jugement, pas une mesure (§2). */
const TETE_MAX = 72

export function teteDeMessage(message: string, defaut: string): { tete: string; reste: string } {
  const coupe = /^(.+?)(?=\s:\s|(?<=[.!?…])\s|$)/su.exec(message)?.[1] ?? ''
  if (coupe === '' || coupe.length > TETE_MAX) return { tete: defaut, reste: ` ${message}` }
  return { tete: coupe, reste: message.slice(coupe.length) }
}
