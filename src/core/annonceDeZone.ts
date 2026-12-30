/**
 * Ce qu'un lecteur d'écran entend d'une zone qui se charge.
 *
 * Une région d'annonce ne parle que si elle est déjà là quand son texte
 * change (#753), et hors d'un conteneur `inert`. Elle vivait dans le choix de
 * zone, donc dans la feuille du téléphone : repliée, ou sur un autre onglet,
 * les trois minutes d'attente passaient sans un mot, leur fin comprise (#989).
 */
interface EtatDeZone {
  chargement: boolean
  /** Le choix de zone est replié ou sur un autre onglet : ses avis se taisent. */
  choixHorsDAtteinte: boolean
  erreur: string | null
  /** `null` tant qu'aucune zone n'est affichée. */
  zone: { nom: string; itineraires: number } | null
}

export function annonceDeZone({
  chargement,
  choixHorsDAtteinte,
  erreur,
  zone,
}: EtatDeZone): string {
  // À portée, l'attente et l'erreur ont leur propre avis : on ne les dit
  // pas deux fois.
  if (chargement) return choixHorsDAtteinte ? 'Chargement de la zone…' : ''
  if (erreur !== null && choixHorsDAtteinte) return erreur
  if (zone === null) return ''
  // « Affichée » et le nom : après un échec ou une annulation, c'est la zone
  // précédente qui reste, et « chargée » l'aurait fait passer pour celle
  // demandée.
  const s = zone.itineraires > 1 ? 's' : ''
  return `Zone affichée : ${zone.nom}, ${String(zone.itineraires)} itinéraire${s}`
}
