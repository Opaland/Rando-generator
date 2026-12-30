import { verdictDuTexte } from './redactionClaude.ts'

/**
 * Les textes que Claude écrit la nuit, en CI, sur des faits publics (#794,
 * décision de Cédric du 04/12 : le modèle Netatmo). Ce module décide sans
 * réseau : ce qui est à écrire, si le budget du jour le permet, et si un
 * texte peut être montré. L'appel vit dans `scripts/claude-nuit.mjs`.
 */

/** 0,50 $ par jour (UTC) : budget tranché par Cédric le 04/12 (#794). */
export const PLAFOND_DOLLARS_JOUR = 0.5

/** Un objet (relation OSM, jeu PDIPR, zone) et les faits publics qu'on en dit. */
export interface Candidat {
  cle: string
  faits: unknown
  /** L'attribution de chaque source des faits : un texte sans elle n'est pas montré. */
  sources: string[]
}

/** Un texte écrit, tel qu'il est publié dans `data/textes-claude/<fonction>.json`. */
export interface TexteDeNuit extends Candidat {
  texte: string
  modele: string
  cout: number | null
  date: string
  /** La version de la consigne qui l'a écrit : une consigne plus récente le remplace. */
  version: number
}

/**
 * Un texte écrit puis écarté (nombre inventé, réponse coupée, refus). Sans
 * cette trace, l'objet restait « à écrire » et était repayé chaque nuit.
 */
export interface TexteRefuse extends Candidat {
  refuse: true
  modele: string
  cout: number | null
  date: string
  version: number
}

export function entreeDeRefus(
  candidat: Candidat,
  meta: Pick<TexteRefuse, 'modele' | 'cout' | 'date' | 'version'>,
): TexteRefuse {
  return { ...candidat, ...meta, refuse: true }
}

/**
 * Les textes déjà publiés à garder : ceux des candidats, et ceux des objets
 * que la fonction déclare (`cles`) même quand ils n'ont pas pu être calculés
 * cette nuit — une panne ne doit ni effacer un texte ni le faire repayer. Un
 * objet retiré de la liste emporte son texte.
 */
export function textesConserves<T>(
  candidats: readonly Candidat[],
  existants: Readonly<Record<string, T>>,
  cles: readonly string[] = [],
): Record<string, T> {
  const gardees = new Set([...candidats.map((c) => c.cle), ...cles])
  return Object.fromEntries(Object.entries(existants).filter(([cle]) => gardees.has(cle)))
}

/** Le journal des dépenses : un jour UTC, et ce qu'il a coûté. */
export interface JournalDeDepense {
  jour: string
  /** `null` : un appel au coût inconnu a eu lieu ce jour-là. */
  depense: number | null
}

/** Un JSON dont l'ordre des clés ne compte pas : deux faits égaux s'écrivent pareil. */
export function jsonStable(valeur: unknown): string {
  if (Array.isArray(valeur)) return `[${valeur.map(jsonStable).join(',')}]`
  if (valeur !== null && typeof valeur === 'object') {
    const o = valeur as Record<string, unknown>
    return `{${Object.keys(o)
      .sort()
      .map((k) => `${JSON.stringify(k)}:${jsonStable(o[k])}`)
      .join(',')}}`
  }
  // `undefined` (ou une fonction) ne s'écrit pas en JSON, malgré le type déclaré.
  const texte = JSON.stringify(valeur) as string | undefined
  return texte ?? 'null'
}

/**
 * Les candidats dont le texte est à écrire : absent, écrit sur d'autres
 * faits, ou par une consigne plus ancienne. Rien d'autre ne coûte un appel.
 */
export function aEcrire(
  candidats: readonly Candidat[],
  existants: Readonly<Record<string, TexteDeNuit | TexteRefuse | undefined>>,
  version: number,
): Candidat[] {
  return candidats.filter((c) => {
    const e = Object.hasOwn(existants, c.cle) ? existants[c.cle] : undefined
    return !e || e.version !== version || jsonStable(e.faits) !== jsonStable(c.faits)
  })
}

/**
 * Ce qui a été dépensé le jour donné. Un journal d'un autre jour vaut zéro ;
 * un journal illisible vaut un coût inconnu — le plafond se tient plus tôt,
 * jamais plus tard.
 */
export function depenseDuJour(journal: unknown, jour: string): number | null {
  if (journal === null || journal === undefined) return 0
  if (typeof journal !== 'object') return null
  const j = journal as Record<string, unknown>
  if (j.jour !== jour) return typeof j.jour === 'string' ? 0 : null
  return typeof j.depense === 'number' && Number.isFinite(j.depense) && j.depense >= 0 ? j.depense : null
}

/**
 * Le journal tel qu'il est lu sur la branche de données : `null` si le
 * fichier n'existe pas (zéro dépensé), une forme sans jour s'il est
 * illisible — ce qui vaut un plafond atteint. Confondre les deux remettait
 * le plafond à zéro sur un fichier tronqué (relecture adverse de #794).
 */
export function lireJournal(contenu: string | null): unknown {
  if (contenu === null) return null
  try {
    const lu = JSON.parse(contenu) as unknown
    // `null` ou un tableau écrits dans le fichier ne sont pas un fichier
    // absent : les confondre remettait le plafond à zéro (revue du 07/12).
    return lu !== null && typeof lu === 'object' && !Array.isArray(lu) ? lu : ILLISIBLE
  } catch {
    return ILLISIBLE
  }
}

const ILLISIBLE = { jour: null, depense: null } as const

/**
 * Le journal à réécrire quand le passage s'arrête sur une dépense inconnue :
 * un journal illisible, qui n'a pas de jour, bloquerait sinon **toutes** les
 * nuits suivantes, puisque aucun appel ne le réécrit (revue du 07/12). Daté
 * du jour, il bloque ce jour-là et laisse repartir le lendemain.
 */
export function journalApresArret(journal: unknown, jour: string): unknown {
  return journal !== null &&
    typeof journal === 'object' &&
    typeof (journal as Record<string, unknown>).jour === 'string'
    ? journal
    : { jour, depense: null }
}

/** Le journal après un appel : un coût inconnu rend la dépense du jour inconnue. */
export function ajouterDepense(journal: unknown, jour: string, cout: number | null): JournalDeDepense {
  const avant = depenseDuJour(journal, jour)
  return { jour, depense: avant === null || cout === null ? null : avant + cout }
}

/**
 * Un appel de plus est-il permis ? Le passage s'arrête dès que le plafond
 * est atteint : le dernier appel peut le dépasser de son propre coût, jamais
 * davantage.
 */
export function peutDepenser(depense: number | null): boolean {
  return depense !== null && depense < PLAFOND_DOLLARS_JOUR
}

/**
 * Le nom d'une fonction de texte devient un nom de fichier : rien d'autre
 * que [a-z0-9-], et jamais `journal`, le nom du journal des dépenses : il
 * est rangé à part, mais deux fichiers du même nom se confondraient (#794).
 */
export function nomDeFonctionValide(nom: string): boolean {
  return nom !== 'journal' && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(nom)
}

/**
 * Le texte à montrer, avec l'attribution de ses sources, ou `null`.
 *
 * - L'entrée doit décrire l'objet affiché (`cle`) : des nombres qui
 *   coïncident ne suffisent pas à prêter le texte d'un itinéraire à un autre.
 * - Les nombres sont vérifiés contre les faits que l'application calcule au
 *   moment de l'afficher, pas contre ceux du fichier : un texte dont un
 *   nombre ne correspond plus n'est pas montré.
 * - Les sources sont rendues avec le texte : qui l'affiche affiche aussi
 *   l'attribution (licence des faits OSM et PDIPR).
 *
 * Le fichier est une donnée publiée par la CI, lue comme une réponse de réseau.
 */
export function texteAMontrer(
  entree: unknown,
  cle: string,
  faitsCalcules: unknown,
): { texte: string; sources: string[] } | null {
  if (entree === null || typeof entree !== 'object') return null
  const e = entree as Record<string, unknown>
  if (e.cle !== cle || typeof e.texte !== 'string') return null
  const sources = e.sources
  if (!Array.isArray(sources) || sources.length === 0) return null
  if (!sources.every((s): s is string => typeof s === 'string' && s.trim() !== '')) return null
  const verdict = verdictDuTexte(e.texte, faitsCalcules)
  return verdict.montrable ? { texte: verdict.texte, sources } : null
}

/**
 * Un fichier de la branche `donnees-claude` peut-il partir sur le site ?
 * Seulement un fichier JSON nommé par une fonction déclarée : tout autre
 * fichier (un `.html`, un `.js`) serait servi sur l'origine de
 * l'application, sans CSP — GitHub Pages n'envoie aucun en-tête — et
 * pourrait lire ses données (revue du 07/12).
 * Appelée par le déploiement et par le job `publier`, via
 * `scripts/claude-nuit/textes-publiables.mjs`, qui lui passe les noms du
 * registre. Avant #841, seule la forme du nom était vérifiée : registre
 * vide, un pirate.json partait sur le site.
 */
export function fichierPubliable(
  nomDeFichier: string,
  nomsDeclares: ReadonlySet<string>,
): boolean {
  const m = /^(.+)\.json$/.exec(nomDeFichier)
  const nom = m?.[1]
  return nom !== undefined && nomDeFonctionValide(nom) && nomsDeclares.has(nom)
}
