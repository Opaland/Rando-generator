/**
 * Lecture d'archives ZIP, sans dépendance.
 *
 * C'est la réponse à « prévoir un connecteur Strava ? » (issue #89). L'API
 * Strava impose un `client_secret`, qui ne peut pas vivre dans une
 * application statique sans être publié — il faudrait un serveur, donc un
 * compte, donc des traces qui transitent ailleurs que sur l'appareil. La
 * promesse du produit tomberait. Strava, Garmin, Suunto et Polar permettent
 * en revanche d'exporter *toutes* ses activités en archive : l'utilisateur
 * la dépose, et rien ne sort du navigateur.
 *
 * Le format se lit à la main : un répertoire central en fin de fichier liste
 * les entrées, chacune précédée d'un en-tête local. La décompression est
 * confiée à `DecompressionStream`, présent dans tous les navigateurs
 * modernes — aucune bibliothèque à embarquer ni à maintenir.
 */

export class ZipError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'ZipError'
  }
}

const SIGNATURE_LOCALE = 0x04034b50
const SIGNATURE_CENTRALE = 0x02014b50
const SIGNATURE_FIN = 0x06054b50

/** Taille minimale de l'en-tête de fin, hors commentaire. */
const TAILLE_FIN = 22

/** Longueur maximale du commentaire d'archive, à balayer pour trouver la fin. */
const COMMENTAIRE_MAX = 0xffff

/**
 * Plafond de décompression, par entrée (issue #163).
 *
 * Ce n'est pas une mesure, c'est une décision : une trace GPX d'une longue
 * sortie pèse quelques mégaoctets, jamais soixante-quatre. Au-delà, il s'agit
 * d'un fichier qui ne nous concerne pas — ou d'une archive taillée pour faire
 * tomber l'onglet, ce que quelques kilo-octets de zéros bien compressés
 * suffisent à obtenir.
 *
 * Le plafond est vérifié **deux fois** : sur la taille annoncée, pour refuser
 * sans rien allouer ; puis pendant la lecture, parce que l'en-tête d'une
 * archive hostile est précisément l'endroit où elle ment.
 */
export const TAILLE_MAX_ENTREE = 64 * 1024 * 1024

export interface ZipEntry {
  name: string
  /** 0 = stocké tel quel, 8 = deflate brut. */
  method: number
  compressedSize: number
  uncompressedSize: number
  localHeaderOffset: number
  /** Protégée par un mot de passe : son contenu ne se lit pas ici. */
  chiffree: boolean
}

/**
 * Les 128 caractères du haut de la page de codes 850, celle de l'Europe de
 * l'Ouest sous Windows. La norme ZIP dit 437, mais l'Explorateur écrit la page
 * du système ; les minuscules accentuées sont les mêmes dans les deux, et
 * « À », « È » ou « Ê » n'existent que dans celle-ci.
 */
const PAGE_850 =
  'ÇüéâäàåçêëèïîìÄÅÉæÆôöòûùÿÖÜø£Ø×ƒáíóúñÑªº¿®¬½¼¡«»░▒▓│┤ÁÂÀ©╣║╗╝¢¥┐' +
  '└┴┬├─┼ãÃ╚╔╩╦╠═╬¤ðÐÊËÈıÍÎÏ┘┌█▄¦Ì▀ÓßÔÒõÕµþÞÚÛÙýÝ¯´\u00AD±‗¾¶§÷¸°¨·¹³²■\u00A0'

/** Le nom d'une entrée : en UTF-8 si l'archive le dit ou s'il s'y lit. */
function nomDEntree(octets: Uint8Array, drapeaux: number): string {
  try {
    return new TextDecoder('utf-8', { fatal: (drapeaux & 0x0800) === 0 }).decode(octets)
  } catch {
    return Array.from(octets, (o) =>
      o < 128 ? String.fromCharCode(o) : PAGE_850.charAt(o - 128),
    ).join('')
  }
}

/** Vrai si les quatre premiers octets sont la signature d'un en-tête local. */
export function looksLikeZip(buffer: ArrayBuffer): boolean {
  if (buffer.byteLength < 4) return false
  return new DataView(buffer).getUint32(0, true) === SIGNATURE_LOCALE
}

/**
 * Position de l'en-tête de fin, cherchée depuis la fin : un commentaire
 * d'archive peut le précéder de plusieurs dizaines de kilo-octets.
 */
function trouverFin(vue: DataView): number {
  const debut = Math.max(0, vue.byteLength - TAILLE_FIN - COMMENTAIRE_MAX)
  for (let position = vue.byteLength - TAILLE_FIN; position >= debut; position -= 1) {
    if (vue.getUint32(position, true) === SIGNATURE_FIN) return position
  }
  throw new ZipError(
    'Ce fichier n’est pas une archive ZIP lisible (fin d’archive introuvable).',
  )
}

export function listZipEntries(buffer: ArrayBuffer): ZipEntry[] {
  const vue = new DataView(buffer)
  const fin = trouverFin(vue)

  const nombre = vue.getUint16(fin + 10, true)
  const debutCentral = vue.getUint32(fin + 16, true)
  // Ces sentinelles signalent un en-tête Zip64, que ce lecteur ne connaît
  // pas : au-delà de 65 535 entrées ou de 4 Go, les vraies valeurs vivent
  // ailleurs. Le dire vaut mieux que lire l'archive de travers.
  if (nombre === 0xffff || debutCentral === 0xffffffff) {
    throw new ZipError(
      'Archive trop volumineuse pour être lue ici (format Zip64) : extrayez-la puis déposez les fichiers.',
    )
  }

  const entrees: ZipEntry[] = []
  let position = debutCentral
  for (let index = 0; index < nombre; index += 1) {
    if (position + 46 > vue.byteLength) {
      throw new ZipError('Archive ZIP incomplète : le répertoire est tronqué.')
    }
    if (vue.getUint32(position, true) !== SIGNATURE_CENTRALE) {
      throw new ZipError('Archive ZIP illisible : répertoire central corrompu.')
    }
    const tailleNom = vue.getUint16(position + 28, true)
    const tailleExtra = vue.getUint16(position + 30, true)
    const tailleCommentaire = vue.getUint16(position + 32, true)
    const drapeaux = vue.getUint16(position + 8, true)
    entrees.push({
      name: nomDEntree(new Uint8Array(buffer, position + 46, tailleNom), drapeaux),
      chiffree: (drapeaux & 1) !== 0,
      method: vue.getUint16(position + 10, true),
      compressedSize: vue.getUint32(position + 20, true),
      uncompressedSize: vue.getUint32(position + 24, true),
      localHeaderOffset: vue.getUint32(position + 42, true),
    })
    position += 46 + tailleNom + tailleExtra + tailleCommentaire
  }
  return entrees
}

/**
 * Rassemble les morceaux d'un flux en un seul tableau d'octets, sans jamais
 * dépasser `tailleMax`.
 *
 * Le compteur est la seule défense contre une entrée qui ment sur sa taille :
 * on abandonne dès le dépassement, au lieu de découvrir le problème une fois
 * la mémoire épuisée.
 */
async function collecter(
  flux: ReadableStream<Uint8Array>,
  tailleMax: number,
  nom: string,
): Promise<Uint8Array> {
  const lecteur = flux.getReader()
  const morceaux: Uint8Array[] = []
  let taille = 0
  for (;;) {
    const { done, value } = await lecteur.read()
    if (done) break
    taille += value.byteLength
    if (taille > tailleMax) {
      await lecteur.cancel()
      throw new ZipError(
        `« ${nom} » se décompresse au-delà de ${Math.round(tailleMax / (1024 * 1024))} Mo : ` +
          'le fichier n’a pas été ouvert.',
      )
    }
    morceaux.push(value)
  }
  const entier = new Uint8Array(taille)
  let position = 0
  for (const morceau of morceaux) {
    entier.set(morceau, position)
    position += morceau.byteLength
  }
  return entier
}

async function decompresser(
  source: Uint8Array,
  format: 'deflate-raw' | 'gzip',
  tailleMax: number,
  nom: string,
): Promise<Uint8Array> {
  // Un ReadableStream construit à la main plutôt qu'un Blob : jsdom, où
  // tournent les tests du store, ne fournit pas `Blob.stream()`.
  const entree = new ReadableStream<BufferSource>({
    start(controller) {
      // Copie explicite : le type BufferSource des flux de compression exige
      // un tableau adossé à un ArrayBuffer, pas à une vue partagée.
      controller.enqueue(new Uint8Array(source))
      controller.close()
    },
  })
  return collecter(
    entree.pipeThrough(new DecompressionStream(format)),
    tailleMax,
    nom,
  )
}

interface LectureOptions {
  /** Plafond de décompression pour cette entrée. Injectable pour les tests. */
  tailleMax?: number
}

export async function readZipEntry(
  buffer: ArrayBuffer,
  entry: ZipEntry,
  options: LectureOptions = {},
): Promise<Uint8Array> {
  const tailleMax = options.tailleMax ?? TAILLE_MAX_ENTREE
  // Première vérification : ce que l'archive annonce. Elle évite d'allouer
  // quoi que ce soit quand l'en-tête est honnête.
  if (entry.uncompressedSize > tailleMax) {
    throw new ZipError(
      `« ${entry.name} » annonce ${Math.round(entry.uncompressedSize / (1024 * 1024))} Mo ` +
        'une fois décompressé : le fichier n’a pas été ouvert.',
    )
  }
  const vue = new DataView(buffer)
  const debut = entry.localHeaderOffset
  if (debut + 30 > buffer.byteLength) {
    throw new ZipError(`Archive ZIP incomplète : « ${entry.name} » manque.`)
  }
  if (vue.getUint32(debut, true) !== SIGNATURE_LOCALE) {
    throw new ZipError(`Archive ZIP illisible à l’entrée « ${entry.name} ».`)
  }
  // Les longueurs de nom et d'extra de l'en-tête local peuvent différer de
  // celles du répertoire central : ce sont celles-ci qui donnent le début
  // réel des données.
  const tailleNom = vue.getUint16(debut + 26, true)
  const tailleExtra = vue.getUint16(debut + 28, true)
  const donnees = debut + 30 + tailleNom + tailleExtra
  if (donnees + entry.compressedSize > buffer.byteLength) {
    throw new ZipError(`Archive ZIP incomplète : « ${entry.name} » est tronqué.`)
  }
  const brut = new Uint8Array(buffer, donnees, entry.compressedSize)

  let contenu: Uint8Array
  if (entry.method === 0) contenu = new Uint8Array(brut)
  else if (entry.method === 8)
    contenu = await decompresser(brut, 'deflate-raw', tailleMax, entry.name)
  else {
    throw new ZipError(
      `« ${entry.name} » utilise une compression non prise en charge.`,
    )
  }

  // Les archives Strava contiennent des `.gpx.gz` : le ZIP les stocke tels
  // quels, la compression est à l'intérieur. Reconnue au contenu, comme pour
  // un fichier déposé seul (#985).
  return enGzip(contenu)
    ? decompresser(contenu, 'gzip', tailleMax, entry.name)
    : contenu
}

/** Un flux gzip se reconnaît à ses deux premiers octets (RFC 1952, §2.3.1). */
export function looksLikeGzip(buffer: ArrayBuffer): boolean {
  return enGzip(new Uint8Array(buffer, 0, Math.min(2, buffer.byteLength)))
}

function enGzip(octets: Uint8Array): boolean {
  return octets[0] === 0x1f && octets[1] === 0x8b
}

/**
 * Le contenu d'un `.gz` déposé seul (#976) : le même décompresseur que pour un
 * `.gpx.gz` rangé dans une archive. L'appelant peut relever le plafond
 * (`store/gzipSeul.ts`, #1065).
 */
export async function ouvrirUnGzip(
  buffer: ArrayBuffer,
  nom: string,
  options: LectureOptions = {},
): Promise<Uint8Array> {
  try {
    return await decompresser(
      new Uint8Array(buffer),
      'gzip',
      options.tailleMax ?? TAILLE_MAX_ENTREE,
      nom,
    )
  } catch (error) {
    // Un manque de mémoire n'est pas un fichier abîmé.
    if (error instanceof ZipError || error instanceof RangeError) throw error
    throw new ZipError('Ce fichier compressé (.gz) est endommagé ou incomplet.')
  }
}

const EXTENSIONS_TRACE = ['.gpx', '.fit', '.tcx', '.gpx.gz', '.tcx.gz', '.fit.gz']

/** Un dossier, ou les métadonnées que macOS glisse dans ses archives. */
function estUnDecor(nom: string): boolean {
  return nom.endsWith('/') || nom.startsWith('__macosx/') || nom.includes('/._')
}

/**
 * Les archives rangées dans l'archive : l'export de compte Garmin met ses
 * `.fit` dans des ZIP, à l'intérieur du sien.
 */
export function archivesInterieures(entries: ZipEntry[]): ZipEntry[] {
  return entries.filter(({ name }) => {
    const nom = name.toLowerCase()
    return nom.endsWith('.zip') && !estUnDecor(nom)
  })
}

/**
 * Ne garde que ce qui peut contenir une trace.
 *
 * Une archive Strava contient aussi des CSV, des photos, des dossiers et,
 * sur macOS, un `__MACOSX` de métadonnées. Rien de tout cela n'est une
 * erreur d'import : ce sont des fichiers qui ne nous concernent pas.
 */
export function entreesDeTrace(entries: ZipEntry[]): ZipEntry[] {
  const racine = racineDUnExportStrava(entries)
  return entries.filter((entry) => {
    const nom = entry.name.toLowerCase()
    if (estUnDecor(nom)) return false
    if (racine !== null && nom.startsWith(`${racine}routes/`)) return false
    return EXTENSIONS_TRACE.some((extension) => nom.endsWith(extension))
  })
}

/**
 * Le dossier d'un export de compte Strava dans l'archive, en minuscules et
 * avec sa barre finale — vide quand l'export est à la racine —, ou `null` si
 * l'archive n'en est pas un.
 *
 * Un export se reconnaît à `activities.csv` **et** au dossier `activities/`
 * à côté de lui. Les deux, parce que « routes » est un nom ordinaire : dans
 * une archive faite à la main, quelqu'un y range peut-être ses sorties. Et à
 * n'importe quelle profondeur : rezippé depuis le Finder, l'export descend
 * d'un cran sous un dossier racine.
 *
 * Dans un tel export, `routes/` contient les parcours **planifiés** — tracés
 * à l'avance, jamais marchés. Importés, ils créditaient des sentiers où
 * personne n'était passé (#910).
 *
 * Reconnu à sa structure, lue sur un export reconstitué le 26/12 ; à
 * confirmer sur un vrai export, dont ce code n'a pas vu d'exemplaire.
 */
export function racineDUnExportStrava(entries: ZipEntry[]): string | null {
  const noms = entries.map((entry) => entry.name.toLowerCase())
  const racines = noms
    .filter((nom) => nom === 'activities.csv' || nom.endsWith('/activities.csv'))
    .map((nom) => nom.slice(0, -'activities.csv'.length))
    .filter((racine) => noms.some((nom) => nom.startsWith(`${racine}activities/`)))
    // La moins profonde : un export rangé dans un autre ne décide pas pour lui.
    .sort((a, b) => a.length - b.length)
  return racines[0] ?? null
}
