/**
 * Géolocalisation : la position vient de l'API du navigateur et ne quitte
 * jamais l'appareil — elle n'est ni stockée, ni envoyée, ni journalisée.
 * Ce module ne contient que la partie pure (messages, formatage) ; l'appel
 * à `navigator.geolocation` vit dans le store.
 */

/**
 * `enableHighAccuracy` sollicite le GPS plutôt que le réseau : c'est plus
 * gourmand en batterie, mais une position à 500 m près n'a aucun intérêt
 * pour savoir si l'on est sur le bon sentier.
 */
export const GEO_OPTIONS: PositionOptions = {
  enableHighAccuracy: true,
  maximumAge: 5_000,
  timeout: 20_000,
}

const MESSAGE_REFUS =
  'Localisation refusée. Autorisez l’accès à votre position dans les réglages du navigateur pour ce site.'

/**
 * Sur la carte, quand la position tarde et que le suivi continue (#954).
 * « Réessayez à découvert » invitait à toucher le bouton, donc à l'éteindre.
 * Court exprès : au téléphone, une phrase de plus poussait ce bouton sous la
 * feuille.
 */
const MESSAGE_RECHERCHE =
  'Position introuvable pour l’instant. La recherche continue.'

/** Codes de GeolocationPositionError (norme W3C). */
export const GEO_PERMISSION_DENIED = 1
export const GEO_POSITION_UNAVAILABLE = 2
export const GEO_TIMEOUT = 3

/**
 * Vrai pour une erreur après laquelle aucune position ne viendra.
 *
 * La norme W3C n'en connaît qu'une : le refus. Un signal perdu (2) ou un
 * délai dépassé (3) n'arrêtent pas un `watchPosition`, qui livre la position
 * suivante dès qu'il en a une — c'est l'ordinaire d'un sous-bois ou d'une
 * gorge. Les traiter comme un refus arrêtait une sortie à la première
 * position manquée (#913).
 *
 * Aucun délai de tolérance ici : la distinction est celle de la norme, pas
 * un seuil (CLAUDE.md §2).
 */
export function erreurSansRetour(code: number): boolean {
  return code === GEO_PERMISSION_DENIED
}

/**
 * Ce que l'enregistreur dit quand le signal manque sans que rien s'arrête.
 *
 * « Peut ne pas être compté » : au-delà de vingt secondes sans position, le
 * tracé est coupé et le trou n'est ni mesuré ni relié (`MAX_GAP_MS` dans
 * `sortieEnCours.ts`) ; en deçà, les deux points sont reliés en ligne droite.
 */
const MESSAGE_SIGNAL_PERDU =
  'Signal GPS introuvable pour l’instant. L’enregistrement continue et le ' +
  'tracé reprendra dès que la position revient ; le chemin fait sans signal ' +
  'peut ne pas être compté.'

/**
 * L'alerte de l'enregistreur, une fois le signal revenu ou la sortie en
 * pause : seule celle du signal perdu s'en va. Toute autre — une sortie que
 * le disque a refusée — reste jusqu'à ce qu'on y réponde (#954).
 */
export function sansSignalPerdu(alerte: string | null): string | null {
  return signalPerdu(alerte) ? null : alerte
}

/** Le signal manque-t-il à la sortie en cours, d'après son alerte ? */
export function signalPerdu(alerte: string | null): boolean {
  return alerte === MESSAGE_SIGNAL_PERDU
}

/** Ce que l'enregistreur affiche après une erreur, selon qu'elle passe ou non. */
export function messagePendantLaSortie(code: number): string {
  return erreurSansRetour(code) ? MESSAGE_REFUS : MESSAGE_SIGNAL_PERDU
}

/**
 * La carte après une erreur de position. Après une erreur qui passe, le
 * suivi reste ouvert (`store/veilleGeo.ts`) : l'afficher éteint le
 * laisserait ouvert pour personne. Seul le refus l'éteint.
 */
export function carteApresErreur(code: number): {
  geoError: string
  geoWatching?: false
  userPosition?: null
} {
  return erreurSansRetour(code)
    ? { geoWatching: false, userPosition: null, geoError: MESSAGE_REFUS }
    : { geoError: MESSAGE_RECHERCHE }
}

/**
 * La carte cherche encore, et sa dernière position date d'avant (#954) : le
 * point et ses coordonnées ne disent plus où l'on est. Une position reçue
 * efface l'erreur, donc l'une et l'autre ne vont ensemble que là.
 */
export function positionAncienne(carte: {
  geoWatching: boolean
  geoError: string | null
}): boolean {
  return carte.geoWatching && carte.geoError !== null
}

/** « ± 12 m » — arrondi honnête, sans fausse précision. */
export function formatAccuracy(meters: number): string {
  if (!Number.isFinite(meters) || meters < 0) return ''
  const rounded = meters < 10 ? Math.round(meters) : Math.round(meters / 5) * 5
  return `± ${rounded} m`
}

/**
 * Au-delà de ce seuil, la position est trop imprécise pour situer quelqu'un
 * sur un sentier : on l'affiche quand même, mais en le signalant.
 */
const POOR_ACCURACY_METERS = 50

export function isAccuracyPoor(meters: number): boolean {
  return !Number.isFinite(meters) || meters > POOR_ACCURACY_METERS
}
