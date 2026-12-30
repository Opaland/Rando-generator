import { AllocateurPerso } from './identifiantsPerso.ts'
import type { ParcoursDeclare } from './declaratif.ts'
import { traverseAntimeridien } from './domaine.ts'
import { instantDe, jourLocal } from './valeurLue.ts'
import { isWgs84Coordinate } from './geo.ts'
import { trackFingerprint } from './gpx.ts'
import type { Itinerary, LonLat, Track } from './types.ts'

/**
 * Sauvegarde complète, exportable et réimportable (issue #132).
 *
 * Tout vit dans l'IndexedDB du navigateur : rien ne suit d'un appareil à
 * l'autre, et vider les données du site efface des années de traces. C'est le
 * prix du « vos traces ne quittent jamais votre navigateur », et c'est le bon
 * prix — à condition de laisser une porte de sortie manuelle plutôt qu'un
 * compte et une synchronisation serveur.
 *
 * Le fichier est un JSON gzippé. JSON parce qu'il reste lisible et réparable
 * à la main dix ans plus tard ; gzippé parce qu'une trace est un long texte
 * de coordonnées, qui se réduit d'un ordre de grandeur.
 */

/** Erreur de sauvegarde, message affichable tel quel à l'utilisateur. */
export class BackupError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'BackupError'
  }
}

export const BACKUP_FORMAT = 'sentiers-sauvegarde'
export const BACKUP_VERSION = 1

interface BackupReglages {
  toleranceMeters?: number
  completionPct?: number
}

interface Backup {
  format: typeof BACKUP_FORMAT
  version: number
  exportedAt: string
  tracks: Track[]
  customItineraries: Itinerary[]
  settings: BackupReglages
  /**
   * Les itinéraires déclarés parcourus (issue #158).
   *
   * Toujours présent en lecture, même pour une sauvegarde écrite avant que
   * cela existe : une liste vide plutôt qu'`undefined`, pour qu'aucun
   * appelant n'ait à s'en souvenir.
   */
  parcoursDeclares: ParcoursDeclare[]
  /** Les itinéraires suivis comme objectifs (#1150). Vide avant la 1.12. */
  objectifs: number[]
}

/**
 * Ce qui part dans la sauvegarde : ce que l'utilisateur a créé ou importé.
 *
 * Pas les itinéraires téléchargés d'OpenStreetMap : ils se re-téléchargent en
 * un clic, pèsent des mégaoctets, et ne lui appartiennent pas.
 */
export function buildBackup(parts: {
  tracks: Track[]
  customItineraries: Itinerary[]
  settings: BackupReglages
  parcoursDeclares?: ParcoursDeclare[]
  objectifs?: number[]
  exportedAt: string
}): Backup {
  return {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    exportedAt: parts.exportedAt,
    tracks: parts.tracks,
    customItineraries: parts.customItineraries,
    settings: parts.settings,
    parcoursDeclares: parts.parcoursDeclares ?? [],
    objectifs: parts.objectifs ?? [],
  }
}

export function serialiserBackup(backup: Backup): string {
  return JSON.stringify(backup)
}

/**
 * Nom du fichier téléchargé, daté du jour **local** de l'export — comme le
 * bilan (#565). Il lisait le début de la chaîne ISO, c'est-à-dire le jour
 * UTC : un même soir en Guadeloupe, « sauvegarde-…-16 » et « bilan-…-15 ».
 */
export function backupFilename(isoNow: string): string {
  // Un horodatage ISO, et seulement lui : `Date.parse` lit aussi
  // « le 2026-08-20 », et le nom ne doit rien dater d'une chaîne quelconque.
  const instant = /^\d{4}-\d{2}-\d{2}/.test(isoNow) ? instantDe(isoNow) : null
  const jour = instant === null ? null : jourLocal(instant)
  return jour
    ? `sauvegarde-sentiers-${jour}.json.gz`
    : 'sauvegarde-sentiers.json.gz'
}

/**
 * Compresse la sauvegarde pour le téléchargement.
 *
 * Une trace, c'est un long texte de coordonnées : gzip le réduit d'un ordre
 * de grandeur, et le fichier reste un JSON qu'on peut décompresser à la main
 * avec n'importe quel outil.
 */
export async function compresserBackup(texte: string): Promise<Uint8Array> {
  const source = new ReadableStream<BufferSource>({
    start(controller) {
      controller.enqueue(new TextEncoder().encode(texte))
      controller.close()
    },
  })
  return collecter(source.pipeThrough(new CompressionStream('gzip')))
}

async function collecter(flux: ReadableStream<Uint8Array>): Promise<Uint8Array> {
  const lecteur = flux.getReader()
  const morceaux: Uint8Array[] = []
  let taille = 0
  for (;;) {
    const { done, value } = await lecteur.read()
    if (done) break
    morceaux.push(value)
    taille += value.length
  }
  const sortie = new Uint8Array(taille)
  let offset = 0
  for (const morceau of morceaux) {
    sortie.set(morceau, offset)
    offset += morceau.length
  }
  return sortie
}

function estGzip(octets: Uint8Array): boolean {
  return octets[0] === 0x1f && octets[1] === 0x8b
}

async function degzipper(octets: Uint8Array): Promise<string> {
  // Flux construit à la main : jsdom n'implémente pas Blob.stream(), et on ne
  // veut pas d'une dépendance de décompression pour trois octets d'en-tête.
  const source = new ReadableStream<BufferSource>({
    start(controller) {
      controller.enqueue(new Uint8Array(octets))
      controller.close()
    },
  })
  const lecteur = source
    .pipeThrough(new DecompressionStream('gzip'))
    .getReader()
  const decodeur = new TextDecoder()
  let texte = ''
  for (;;) {
    const { done, value } = await lecteur.read()
    if (done) break
    texte += decodeur.decode(value, { stream: true })
  }
  return texte + decodeur.decode()
}

/** De quoi lire l'en-tête d'une sauvegarde, sans charger des années de sorties. */
const OCTETS_DU_DEBUT = 65_536

/** Ce qu'écrit `buildBackup` en premier : reconnu au contenu, pas au nom. */
const DEBUT_DE_SAUVEGARDE = new RegExp(`^\\s*\\{\\s*"format"\\s*:\\s*"${BACKUP_FORMAT}"`)

/**
 * Ce fichier est-il une sauvegarde de Sentiers, compressée ou non (#1004) ?
 *
 * Seul le début est lu. Un fichier illisible répond non : c'est à la lecture
 * qui suit de dire pourquoi.
 */
export async function estUneSauvegarde(fichier: Blob): Promise<boolean> {
  try {
    const octets = new Uint8Array(
      await fichier.slice(0, OCTETS_DU_DEBUT).arrayBuffer(),
    )
    const debut = estGzip(octets) ? await premierMorceau(octets) : octets
    return DEBUT_DE_SAUVEGARDE.test(new TextDecoder().decode(debut))
  } catch {
    return false
  }
}

/** Le premier morceau décompressé d'un gzip dont on n'a que le début. */
async function premierMorceau(octets: Uint8Array): Promise<Uint8Array | undefined> {
  const flux = new DecompressionStream('gzip')
  const lecteur = flux.readable.getReader()
  // Demandé avant d'écrire : la fin manque, et l'erreur qu'elle lève
  // emporterait un morceau que personne n'attendait encore.
  const lecture = lecteur.read()
  const plume = flux.writable.getWriter()
  void plume.write(new Uint8Array(octets)).then(() => plume.close()).catch(() => undefined)
  const { value } = await lecture
  void lecteur.cancel().catch(() => undefined)
  return value
}

/**
 * Un fichier de sauvegarde vient du disque : rien n'y est garanti. Tout est
 * relu comme des valeurs inconnues, jamais comme les types du programme —
 * sans quoi le compilateur nous certifierait des formes qu'il n'a pas vues.
 */
function champs(valeur: unknown): Record<string, unknown> | null {
  return typeof valeur === 'object' && valeur !== null
    ? (valeur as Record<string, unknown>)
    : null
}

/**
 * Un point, et un point **sur le globe** (#559). `estPoint` ne vérifiait
 * que deux nombres : `[4.5, 95]` passait, et une trace de 2 780 km venue
 * d'une sauvegarde modifiée à la main restait en base. GPX, TCX, FIT et
 * l'enregistreur appellent la même règle.
 */
function estPoint(valeur: unknown): boolean {
  return Array.isArray(valeur) && valeur.length === 2 && isWgs84Coordinate(valeur)
}

function estTrace(valeur: unknown): valeur is Track {
  const t = champs(valeur)
  if (!t) return false
  const points = t['points']
  return (
    typeof t['id'] === 'string' &&
    typeof t['filename'] === 'string' &&
    Array.isArray(points) &&
    // Une trace sans point ne dit rien et fausserait le compte des sorties.
    points.length > 0 &&
    points.every(estPoint) &&
    /*
      Quatrième chemin par lequel des coordonnées entrent, et le plus facile
      à oublier — c'est déjà `importerSauvegarde` qui manquait à la garde de
      démonstration (CLAUDE.md §4). Une sauvegarde peut venir d'une version
      antérieure à la borne du domaine (#170), ou avoir été modifiée à la
      main : une trace qui franchit ±180° est écartée ici comme elle l'aurait
      été à l'import.
    */
    !traverseAntimeridien(points as LonLat[])
  )
}

/**
 * Un parcours déclaré lisible (issue #158).
 *
 * `date` peut être absente ou nulle — « je ne sais plus quand » est une
 * réponse complète, pas une donnée manquante.
 */
function estParcoursDeclare(valeur: unknown): valeur is ParcoursDeclare {
  const p = champs(valeur)
  if (!p) return false
  const date = p['date']
  return (
    typeof p['itineraryId'] === 'number' &&
    typeof p['declareLe'] === 'string' &&
    (date === null || date === undefined || typeof date === 'string')
  )
}

function estItineraire(valeur: unknown): valeur is Itinerary {
  const i = champs(valeur)
  if (!i) return false
  const ways = i['ways']
  return (
    typeof i['osmRelationId'] === 'number' &&
    Array.isArray(ways) &&
    ways.length > 0 &&
    ways.every((way) => {
      const coords = champs(way)?.['coords']
      // Vérifier chaque coordonnée, pas seulement que `coords` est un
      // tableau : un `null` glissé là se propageait jusqu'au calcul de
      // longueur et au rendu de la carte, très loin d'ici (issue #166).
      return (
        Array.isArray(coords) &&
        coords.length > 0 &&
        coords.every(estPoint) &&
        // La garde de la trace (#170) manquait à l'itinéraire perso (#559).
        !traverseAntimeridien(coords as LonLat[])
      )
    })
  )
}

/**
 * Relit une sauvegarde, compressée ou non.
 *
 * On accepte les deux formes : le fichier téléchargé est gzippé, mais
 * quelqu'un qui l'a décompressé pour regarder dedans doit pouvoir le
 * réimporter tel quel.
 */
export async function lireArchiveBackup(
  source: string | Uint8Array | ArrayBuffer,
): Promise<Backup> {
  let texte: string
  if (typeof source === 'string') {
    texte = source
  } else {
    const octets =
      source instanceof Uint8Array ? source : new Uint8Array(source)
    try {
      texte = estGzip(octets)
        ? await degzipper(octets)
        : new TextDecoder().decode(octets)
    } catch (error) {
      // Un manque de mémoire n'est pas un fichier abîmé.
      if (error instanceof RangeError) throw error
      throw new BackupError(
        'Cette sauvegarde est endommagée ou incomplète : son téléchargement a ' +
          'peut-être été coupé. Copiez-la de nouveau, puis réessayez.',
      )
    }
  }

  let donnees: unknown
  try {
    donnees = JSON.parse(texte)
  } catch {
    throw new BackupError(
      'Ce fichier n’est pas une sauvegarde Sentiers : son contenu est illisible.',
    )
  }

  const brut = champs(donnees)
  if (!brut) {
    throw new BackupError('Ce fichier n’est pas une sauvegarde Sentiers.')
  }
  if (brut['format'] !== BACKUP_FORMAT) {
    throw new BackupError(
      'Ce fichier n’est pas une sauvegarde Sentiers. Choisissez le fichier ' +
        '« sauvegarde-sentiers-….json.gz » produit par « Enregistrer une sauvegarde ».',
    )
  }
  const version = brut['version']
  if (typeof version !== 'number' || version > BACKUP_VERSION) {
    throw new BackupError(
      'Cette sauvegarde a été écrite par une version plus récente de Sentiers ' +
        `(version ${String(version)}). Mettez l’application à jour, puis réessayez.`,
    )
  }

  const reglages = champs(brut['settings'])
  const nombre = (cle: string): number | undefined => {
    const valeur = reglages?.[cle]
    // `1e999` se relit en JSON comme l'infini (fuzz, #670). Garde de
    // lecture seulement : `importerSauvegarde` ne reprend pas ces réglages
    // aujourd'hui (#559), et la plage n'est pas vérifiée ici.
    return typeof valeur === 'number' && Number.isFinite(valeur) ? valeur : undefined
  }
  const tracks = brut['tracks']
  const persos = brut['customItineraries']
  const declares = brut['parcoursDeclares']
  const objectifs = brut['objectifs']
  const exportedAt = brut['exportedAt']

  return {
    format: BACKUP_FORMAT,
    version,
    exportedAt: typeof exportedAt === 'string' ? exportedAt : '',
    // Une entrée abîmée est écartée, pas fatale : mieux vaut récupérer
    // quatre-vingt-dix-neuf traces sur cent que zéro.
    tracks: Array.isArray(tracks) ? tracks.filter(estTrace) : [],
    customItineraries: Array.isArray(persos)
      ? persos.filter(estItineraire)
      : [],
    // Absent des sauvegardes antérieures à #158 : liste vide, jamais
    // `undefined`, pour qu'aucun appelant n'ait à s'en souvenir.
    parcoursDeclares: Array.isArray(declares)
      ? declares.filter(estParcoursDeclare).map((d) => ({
          itineraryId: d.itineraryId,
          // La garde laisse passer une date absente : le type, lui, ne le dit pas.
          date: typeof d.date === 'string' ? d.date : null,
          declareLe: d.declareLe,
        }))
      : [],
    objectifs: Array.isArray(objectifs)
      ? objectifs.filter((id): id is number => Number.isSafeInteger(id))
      : [],
    settings: {
      ...(nombre('toleranceMeters') !== undefined
        ? { toleranceMeters: nombre('toleranceMeters') as number }
        : {}),
      ...(nombre('completionPct') !== undefined
        ? { completionPct: nombre('completionPct') as number }
        : {}),
    },
  }
}

interface FusionTraces {
  tracks: Track[]
  ajoutees: number
  ignorees: number
}

/**
 * Fusionne, ne remplace jamais.
 *
 * Un import qui écrase est un import qu'on ne peut pas essayer : la même
 * empreinte de tracé est ignorée (c'est la même sortie), un identifiant déjà
 * pris par un contenu différent reçoit un nouvel identifiant.
 */
export function fusionnerTraces(
  existantes: Track[],
  entrantes: Track[],
): FusionTraces {
  const empreintes = new Set(existantes.map((t) => trackFingerprint(t.points)))
  const ids = new Set(existantes.map((t) => t.id))
  const tracks = [...existantes]
  let ajoutees = 0
  let ignorees = 0
  for (const entrante of entrantes) {
    const empreinte = trackFingerprint(entrante.points)
    if (empreintes.has(empreinte)) {
      ignorees += 1
      continue
    }
    empreintes.add(empreinte)
    // Renommer jusqu'à trouver un nom libre : deux entrantes au même
    // identifiant pris recevaient toutes deux `…-importee`, et la seconde
    // écrasait la première en base (trouvé par mutation, 18/10).
    let id = entrante.id
    while (ids.has(id)) id = `${id}-importee`
    ids.add(id)
    tracks.push({ ...entrante, id })
    ajoutees += 1
  }
  return { tracks, ajoutees, ignorees }
}

/**
 * Ce qu'une fusion a ajouté après les `depuis` premiers éléments, posé à la
 * suite de `actuels` sans ce qui y est déjà.
 *
 * Sert à la restauration, qui fusionne sur un état lu avant ses écritures en
 * base et doit déposer sur celui d'après : ce qu'un import a ajouté entre les
 * deux reste (voir `restaurationConcurrente.test.ts`).
 */
export function ajouterLesNeufs<T>(
  actuels: T[],
  fusion: T[],
  depuis: number,
  cle: (element: T) => string | number,
): T[] {
  const connus = new Set(actuels.map(cle))
  return [
    ...actuels,
    ...fusion.slice(depuis).filter((e) => !connus.has(cle(e))),
  ]
}

interface FusionItineraires {
  itineraries: Itinerary[]
  ajoutes: number
  ignores: number
  /**
   * Numéro d'origine → numéro gardé, pour chaque itinéraire entrant —
   * renuméroté, ou écarté comme doublon d'un itinéraire déjà là. Les
   * déclarations de la sauvegarde le suivent (#835).
   */
  renumerotes: Map<number, number>
}

/** Signature de contenu d'un itinéraire perso, indépendante de son numéro. */
function signature(itineraire: Itinerary): string {
  const points = itineraire.ways.flatMap((way) => way.coords)
  const premier = points[0]
  const dernier = points[points.length - 1]
  return [
    itineraire.name ?? '',
    points.length,
    premier ? `${premier[0].toFixed(6)},${premier[1].toFixed(6)}` : '∅',
    dernier ? `${dernier[0].toFixed(6)},${dernier[1].toFixed(6)}` : '∅',
  ].join('|')
}

/**
 * Fusionne les itinéraires personnels.
 *
 * Leurs numéros sont attribués localement (−1, −2, …) : deux appareils
 * donnent le même à deux itinéraires différents. Sans renumérotation, l'import
 * écraserait celui de l'appareil d'accueil.
 *
 * Les chemins se renumérotent à part, un par un (#543) : ils ne dérivent plus
 * du numéro de l'itinéraire depuis #440, et la formule `id * 1 000 − index`
 * qui restait ici tombait sur les chemins d'un import à mille tronçons. Un
 * numéro apporté par la sauvegarde est gardé tant qu'il est libre.
 *
 * `allocateur` est celui du magasin quand il y en a un : il sait ce qu'un
 * import en cours vient de recevoir sans l'avoir encore déposé.
 */
/**
 * La cible d'un numéro d'origine, ou NaN s'il en désigne déjà une autre :
 * deux entrants au même numéro mais au même itinéraire gardé ne sont pas
 * ambigus (revue de passage du 13/12).
 */
function cibleOuAmbigu(table: ReadonlyMap<number, number>, origine: number, cible: number): number {
  const avant = table.get(origine)
  return avant === undefined || avant === cible ? cible : Number.NaN
}

export function fusionnerItineraires(
  existants: Itinerary[],
  entrants: Itinerary[],
  allocateur: AllocateurPerso = new AllocateurPerso(),
): FusionItineraires {
  allocateur.observer(existants)
  const itineraries = [...existants]
  let ajoutes = 0
  let ignores = 0
  const renumerotes = new Map<number, number>()
  const parSignature = new Map(existants.map((i) => [signature(i), i.osmRelationId]))
  for (const entrant of entrants) {
    const deja = parSignature.get(signature(entrant))
    if (deja !== undefined) {
      renumerotes.set(entrant.osmRelationId, cibleOuAmbigu(renumerotes, entrant.osmRelationId, deja))
      ignores += 1
      continue
    }
    const id = allocateur.reserverRelation(entrant.osmRelationId)
      ? entrant.osmRelationId
      : allocateur.relation()
    const ways = entrant.ways.map((way) =>
      allocateur.reserverChemin(way.osmWayId)
        ? way
        : { ...way, osmWayId: allocateur.chemin() },
    )
    itineraries.push({ ...entrant, osmRelationId: id, ways })
    parSignature.set(signature(entrant), id)
    // Deux entrants au même numéro d'origine : une déclaration sur ce
    // numéro ne dit pas lequel elle désigne. Marqué ambigu (NaN), elle est
    // écartée plutôt que posée sur le dernier (relecture adverse de #835).
    renumerotes.set(entrant.osmRelationId, cibleOuAmbigu(renumerotes, entrant.osmRelationId, id))
    ajoutes += 1
  }
  return { itineraries, ajoutes, ignores, renumerotes }
}

/**
 * Compte rendu d'un import, en français et au singulier près.
 *
 * « 12 sorties ajoutées, 3 déjà présentes » : ce qui a été ignoré compte
 * autant que ce qui est entré, sans quoi l'utilisateur se demande où sont
 * passées ses sorties.
 */
export function resumeFusion(
  traces: FusionTraces,
  itineraires: Pick<FusionItineraires, 'itineraries' | 'ajoutes' | 'ignores'>,
  // Les déclarations comptent aussi : une sauvegarde qui n'en portait que
  // des nouvelles se disait « rien de nouveau » (revue du 20/10).
  declarationsAjoutees = 0,
  objectifsAjoutes = 0,
): string {
  const morceaux: string[] = []
  if (traces.ajoutees > 0) {
    morceaux.push(
      traces.ajoutees === 1 ? '1 sortie ajoutée' : `${traces.ajoutees} sorties ajoutées`,
    )
  }
  if (itineraires.ajoutes > 0) {
    morceaux.push(
      itineraires.ajoutes === 1
        ? '1 itinéraire ajouté'
        : `${itineraires.ajoutes} itinéraires ajoutés`,
    )
  }
  if (declarationsAjoutees > 0) {
    morceaux.push(
      declarationsAjoutees === 1
        ? '1 déclaration ajoutée'
        : `${String(declarationsAjoutees)} déclarations ajoutées`,
    )
  }
  if (objectifsAjoutes > 0) {
    morceaux.push(
      objectifsAjoutes === 1 ? '1 objectif ajouté' : `${String(objectifsAjoutes)} objectifs ajoutés`,
    )
  }
  const dejaLa = traces.ignorees + itineraires.ignores
  if (dejaLa > 0) {
    morceaux.push(dejaLa === 1 ? '1 déjà présent' : `${dejaLa} déjà présents`)
  }
  if (morceaux.length === 0) return 'Cette sauvegarde ne contenait rien de nouveau.'
  return `${morceaux.join(', ')}.`
}

/**
 * Le numéro qu'un itinéraire d'une sauvegarde porte ici, ou `null` si rien
 * ne le dit. Un numéro d'OpenStreetMap est le même partout ; un numéro perso
 * suit son itinéraire. Commun aux déclarations et aux objectifs (§4).
 */
function numeroIci(
  id: number,
  persosVenus: ReadonlySet<number>,
  renumerotes: ReadonlyMap<number, number>,
): number | null {
  if (id >= 0) return id
  const suivi = persosVenus.has(id) ? renumerotes.get(id) : undefined
  return suivi === undefined || Number.isNaN(suivi) ? null : suivi
}

/** Les objectifs d'une sauvegarde qui manquent ici, sous leur numéro d'ici (#1150). */
export function objectifsAImporter(
  ici: readonly number[],
  venus: readonly number[],
  itinerairesVenus: readonly Itinerary[],
  renumerotes: ReadonlyMap<number, number>,
): number[] {
  const persosVenus = new Set(itinerairesVenus.map((i) => i.osmRelationId))
  const numeros = venus
    .map((id) => numeroIci(id, persosVenus, renumerotes))
    .filter((id) => id !== null)
  return [...new Set(numeros)].filter((id) => !ici.includes(id))
}

/**
 * Les déclarations « parcouru » d'une sauvegarde à écrire sur cet appareil
 * (#835, revue globale du 12/12).
 *
 * - Une déclaration d'itinéraire perso suit son itinéraire : renuméroté à
 *   la fusion, ou écarté comme doublon d'un itinéraire déjà là. Reprise
 *   telle quelle, elle se collait à l'itinéraire de l'appareil qui portait
 *   le même numéro.
 * - Une déclaration perso qui ne désigne aucun itinéraire de la sauvegarde,
 *   ou qui en désigne deux (même numéro d'origine), est écartée : son
 *   numéro ne dit rien de sûr ici.
 * - Ce qui est déjà déclaré sur l'appareil l'emporte.
 */
export function declarationsAImporter(
  ici: readonly ParcoursDeclare[],
  venues: readonly ParcoursDeclare[],
  itinerairesVenus: readonly Itinerary[],
  renumerotes: ReadonlyMap<number, number>,
): ParcoursDeclare[] {
  const persosVenus = new Set(itinerairesVenus.map((i) => i.osmRelationId))
  const dejaLa = new Set(ici.map((d) => d.itineraryId))
  const retenues: ParcoursDeclare[] = []
  for (const d of venues) {
    const id = numeroIci(d.itineraryId, persosVenus, renumerotes)
    if (id === null || dejaLa.has(id)) continue
    dejaLa.add(id)
    retenues.push({ ...d, itineraryId: id })
  }
  return retenues
}
