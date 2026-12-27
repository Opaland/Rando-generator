import { pourChercher } from '../core/texte.ts'
import type { Itinerary } from '../core/types.ts'

const kmFormat = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 })
const pctFormat = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 })

/** « 12,3 km » à partir de mètres. */
export function formatKm(meters: number): string {
  return `${kmFormat.format(meters / 1000)} km`
}

/**
 * « 34,5 % » à partir d'un pourcentage 0–100, **tronqué** au dixième.
 *
 * Choix de présentation, tranché au jugement (§2) le 20/10, issue #566 :
 * l'arrondi au plus proche affichait « 95 % » à 94,95 % — sans la coche
 * d'un seuil à 95 — et « 100 % » avec 100 m restants, parce que
 * `isCompleted` et les jalons comparent la valeur brute. Tronquer fait
 * dire à l'écran la même chose qu'au calcul : un seuil n'est affiché
 * qu'une fois atteint. Écarté : arrondir aussi la valeur comparée par
 * `isCompleted`, qui changerait ce qui est calculé — une sortie serait
 * dite bouclée à 94,95 %.
 */
export function formatPct(pct: number): string {
  // La tolérance n'arrondit rien : elle absorbe l'erreur flottante.
  // `57 / 100 * 100` vaut 56,99999999999999 — tronqué sans elle, « 56,9 % »
  // (trouvé à la revue du 20/10, 512 paires sur les totaux jusqu'à 2 000).
  // Un millionième de point est très en deçà du plus petit écart réel entre
  // deux pourcentages d'échantillons, qui est de 100 / total.
  return `${pctFormat.format(Math.floor(pct * 10 + 1e-6) / 10)} %`
}

/**
 * « 1 234 m D+ » — le dénivelé, sous une seule forme (#571).
 *
 * Il en avait trois : « 1 234 m D+ » dans l'historique, « 1234 m D+ » dans
 * la liste, « D+ 1234 m » sur les traces et le tracé. Forme tranchée par
 * Cédric le 20/10 : le nombre, l'unité, puis le sens.
 */
export function formatDenivele(metres: number, sens: '+' | '−' = '+'): string {
  return `${Math.round(metres).toLocaleString('fr-FR')} m D${sens}`
}

const moFormat = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 })

/**
 * « 842 o », « 250 ko », « 3,5 Mo » — volume reçu pendant un téléchargement.
 *
 * Pas de décimale avant le mégaoctet : au kilo-octet près, elle défile trop
 * vite pour être lue et ne dit rien de plus.
 */
export function formatOctets(octets: number): string {
  const sain = Number.isFinite(octets) && octets > 0 ? octets : 0
  if (sain < 1024) return `${Math.round(sain)} o`
  if (sain < 1024 * 1024) return `${Math.floor(sain / 1024)} ko`
  return `${moFormat.format(sain / (1024 * 1024))} Mo`
}

/**
 * « il y a 12 jours », « il y a 7 ans » — ancienneté lisible à partir d'un
 * nombre de jours. Les mois sont sautés au-delà de deux ans : à cette échelle
 * ils ne disent plus rien.
 */
export function formatAnciennete(jours: number): string {
  const sain = Math.max(0, Math.round(jours))
  if (sain === 0) return 'aujourd’hui'
  if (sain === 1) return 'hier'
  if (sain < 60) return `il y a ${sain} jours`
  const mois = Math.round(sain / 30)
  if (sain < 730) return `il y a ${mois} mois`
  return `il y a ${Math.round(sain / 365)} ans`
}

/**
 * « 120 m », « 1,2 km » — distance courte, arrondie à ce qui se lit.
 *
 * Sous le kilomètre, la dizaine de mètres suffit : personne ne décide d'un
 * détour à cinq mètres près, et un chiffre trop précis ferait croire à une
 * exactitude que la donnée OSM n'a pas.
 */
export function formatDetour(meters: number): string {
  return formatDistance(meters)
}

/**
 * Une distance parcourue, lisible du premier pas au dernier kilomètre.
 *
 * Même formule que `formatDetour`, et c'est tout l'objet de cette
 * extraction : l'écran de marche et la poignée de la feuille affichaient
 * « 0,1 km » sur les cent premiers mètres d'une sortie, parce qu'ils
 * passaient par `formatKm`. Deux formules pour le même genre de chiffre
 * auraient fini par diverger (CLAUDE.md §4) ; `formatDetour` garde son nom
 * là où il documente l'intention, et délègue.
 *
 * Sous le kilomètre, la dizaine de mètres suffit : un chiffre plus précis
 * ferait croire à une exactitude que ni OSM ni le GPS n'ont.
 */
export function formatDistance(meters: number): string {
  const sain = Number.isFinite(meters) && meters > 0 ? meters : 0
  if (sain < 1_000) return `${Math.round(sain / 10) * 10} m`
  return `${kmFormat.format(sain / 1000)} km`
}

/** « 2 h 30 », « 45 min » — durée lisible à partir de minutes. */
export function formatDuration(minutes: number): string {
  const arrondi = Math.max(0, Math.round(minutes))
  if (arrondi < 60) return `${arrondi} min`
  const heures = Math.floor(arrondi / 60)
  const reste = arrondi % 60
  return reste === 0
    ? `${heures} h`
    : `${heures} h ${reste.toString().padStart(2, '0')}`
}

/**
 * « 1:04:37 », « 12:05 » — un chronomètre qui tourne, à la seconde.
 *
 * Distinct de `formatDuration`, et pas par goût : celui-ci arrondit à la
 * minute, ce qui convient à une sortie rangée mais pas à un chiffre qu'on
 * regarde avancer. Un compteur bloqué une minute entière sur « 3 min »
 * ressemble à une application figée — et sur le terrain, c'est justement la
 * question qu'on se pose.
 *
 * L'heure n'apparaît qu'à partir de la première : « 12:05 » se lit sans
 * effort, « 0:12:05 » demande de compter les segments.
 */
export function formatChrono(millisecondes: number): string {
  const total = Math.max(0, Math.floor(millisecondes / 1000))
  const heures = Math.floor(total / 3600)
  const minutes = Math.floor((total % 3600) / 60)
  const secondes = total % 60
  const mm = minutes.toString().padStart(2, '0')
  const ss = secondes.toString().padStart(2, '0')
  return heures > 0 ? `${String(heures)}:${mm}:${ss}` : `${String(minutes)}:${ss}`
}

/** « Lecture de sortie.gpx (2 sur 5)… » — avancement d'un import multi-fichiers. */
export function importProgressLabel(progress: {
  done: number
  total: number
  filename: string
}): string {
  const rang = Math.min(progress.done + 1, Math.max(progress.total, 1))
  return progress.total > 1
    ? `Lecture de ${progress.filename} (${rang} sur ${progress.total})…`
    : `Lecture de ${progress.filename}…`
}

type Nommable = Pick<
  Itinerary,
  'osmRelationId' | 'ref' | 'name' | 'extremites' | 'partieDe'
>

/**
 * « GR 70 · Luc – Langogne », pour un tronçon qui porte la ref de son
 * parcours : les douze du GR 70 s'appelleraient sinon tous « GR 70 » (#912).
 */
function nomDeTroncon({ ref, extremites, partieDe }: Nommable): string | null {
  if (!ref || !extremites || !partieDe?.length) return null
  return `${ref} · ${extremites.depart} – ${extremites.arrivee}`
}

/** Nom affiché d'un itinéraire : tronçon et ses villes, sinon ref, nom, id. */
export function displayName(itin: Nommable): string {
  return nomDeTroncon(itin) ?? itin.ref ?? itin.name ?? `Itinéraire ${itin.osmRelationId}`
}

/**
 * Le nom d'un itinéraire dans une **phrase** : son numéro et son nom.
 *
 * `displayName` suffit là où le nom vient en sous-titre (listes, cartes,
 * fiche). Dans une phrase il est seul, et le numéro d'un PR est souvent un
 * chiffre : l'annonce de jalon disait « 5 passe 90 %. » (relevé le 26/12
 * autour de Rennes, pour la « Boucle de Vezin »).
 *
 * Le numéro n'est pas répété quand le nom le porte déjà, en mot entier —
 * « GR 7 — Vosges-Pyrénées » —, casse et accents à part.
 */
export function nomComplet(itin: Nommable): string {
  const troncon = nomDeTroncon(itin)
  if (troncon) return troncon
  const { ref, name } = itin
  if (!ref || !name) return ref ?? name ?? `Itinéraire ${itin.osmRelationId}`
  const mots = (texte: string) => pourChercher(texte).split(/[^\p{L}\p{N}]+/u).filter(Boolean)
  const duNom = mots(name)
  const duNumero = mots(ref)
  const dejaPorte = duNom.some((_, i) => duNumero.every((mot, j) => duNom[i + j] === mot))
  return dejaPorte ? name : `${ref} — ${name}`
}
