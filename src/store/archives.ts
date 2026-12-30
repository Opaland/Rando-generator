import { GpxError } from '../core/gpx.ts'
import {
  ZipError,
  archivesInterieures,
  entreesDeTrace,
  listZipEntries,
  looksLikeGzip,
  looksLikeZip,
  racineDUnExportStrava,
  readZipEntry,
  type ZipEntry,
} from '../core/zip.ts'
import { lireLExportStrava, type LectureDeLExport } from '../core/activitesStrava.ts'
import { plafondDUnGzip, sansGzip } from './gzipSeul.ts'

/** Rend la main au navigateur le temps d'un rendu. */
async function pauseRendu(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0))
}

/**
 * Ce qu'un export Strava dit de ses traces (#910) : leur nom, et celles
 * d'un autre sport à laisser de côté. Un `activities.csv` absent ou
 * illisible ne coûte rien : tout est gardé, sous son nom de fichier.
 */
async function lireLExport(
  buffer: ArrayBuffer,
  entrees: ZipEntry[],
  traces: ZipEntry[],
): Promise<LectureDeLExport> {
  const chemins = traces.map((e) => e.name)
  const racine = racineDUnExportStrava(entrees)
  const csv = entrees.find((e) => e.name.toLowerCase() === `${racine}activities.csv`)
  if (racine === null || !csv) return lireLExportStrava(null, chemins)
  try {
    const texte = new TextDecoder().decode(await readZipEntry(buffer, csv))
    return lireLExportStrava(texte, chemins, racine)
  } catch {
    return lireLExportStrava(null, chemins)
  }
}

type Avancement = (nom: string, faits: number, total: number) => void

export interface Developpement {
  fichiers: File[]
  erreurs: string[]
  avis: string[]
  /** Ceux dont `activities.csv` a dit le sport : il l'emporte sur le fichier. */
  sportDit: Set<File>
  /** Relus d'un export après avoir été écartés, avec leur sport (#963). */
  autresSports: Map<File, string>
  /** Les archives déposées dont on a laissé des activités de côté. */
  avecEcartees: File[]
  /** Ceux qui sortent d'une archive : personne ne les a choisis un par un. */
  extraits: Set<File>
}

/**
 * Remplace chaque archive déposée par les traces qu'elle contient.
 *
 * C'est ce qui tient lieu de connecteur Strava ou Garmin : l'utilisateur
 * exporte ses données chez eux et dépose l'archive ici (issue #89). Ce qui
 * n'est pas une trace — CSV de profil, photos, métadonnées macOS — est
 * ignoré sans être compté comme une erreur : ce sont des fichiers qui ne
 * nous concernent pas, pas des fichiers ratés.
 *
 * `ecartees` ne rend que l'inverse : les activités d'un autre sport laissées de
 * côté au premier passage, pour que la personne tranche (#963).
 */
export async function developperArchives(
  fichiers: File[],
  avancement: Avancement,
  ecartees = false,
): Promise<Developpement> {
  const sortie: Developpement = {
    fichiers: [],
    erreurs: [],
    avis: [],
    sportDit: new Set(),
    autresSports: new Map(),
    avecEcartees: [],
    extraits: new Set(),
  }
  for (const [rang, depose] of fichiers.entries()) {
    let fichier = depose
    let buffer: ArrayBuffer
    try {
      buffer = await fichier.arrayBuffer()
    } catch {
      sortie.erreurs.push(
        `${fichier.name} : lecture impossible. Si le fichier est très lourd, essayez depuis un ordinateur.`,
      )
      continue
    }
    // Un `export.zip.gz` est une archive : le test ZIP se fait après (#985).
    if (looksLikeGzip(buffer)) {
      // Un dossier de `.gpx.gz` se décompresse en entier avant la première
      // lecture : sans avancement, l'écran semblait figé (#985).
      avancement(depose.name, rang, fichiers.length)
      await pauseRendu()
      try {
        fichier = await sansGzip(fichier, buffer)
        buffer = await fichier.arrayBuffer()
      } catch (error) {
        const dit = error instanceof GpxError ? error.message : 'lecture impossible.'
        sortie.erreurs.push(`${depose.name} : ${dit}`)
        continue
      }
    }
    if (!looksLikeZip(buffer)) {
      sortie.fichiers.push(fichier)
      continue
    }
    try {
      const avis = sortie.avis.length
      const trouve = await ouvrir(fichier.name, buffer, sortie, avancement, {
        descendre: true,
        ecartees,
      })
      // Un avis d'archive ne dit que cela : des activités laissées de côté.
      if (sortie.avis.length > avis) sortie.avecEcartees.push(depose)
      if (!trouve) {
        sortie.erreurs.push(
          `${fichier.name} : aucun fichier GPX, FIT ou TCX dans cette archive.`,
        )
      }
    } catch (error) {
      sortie.erreurs.push(refus(fichier.name, error, 'archive illisible.'))
    }
  }
  return sortie
}

/** Les archives à revoir, sans la même deux fois quand elle est redéposée. */
export function ajouterArchives(deja: File[], neuves: File[]): File[] {
  const neuve = (a: File) => neuves.some((b) => b.name === a.name && b.size === a.size)
  return [...deja.filter((a) => !neuve(a)), ...neuves]
}

function refus(nom: string, error: unknown, sinon: string): string {
  return `${nom} : ${error instanceof ZipError ? error.message : sinon}`
}

/**
 * Verse dans `sortie` les traces d'une archive, et de celles qu'elle contient :
 * l'export Garmin range ses `.fit` dans des ZIP. Un seul étage — au-delà, on
 * ne connaît aucun export, et une archive hostile s'emboîte sans fin.
 *
 * Rend faux quand il n'y avait rien à y prendre.
 */
async function ouvrir(
  archive: string,
  buffer: ArrayBuffer,
  sortie: Developpement,
  avancement: Avancement,
  { descendre, ecartees }: { descendre: boolean; ecartees: boolean },
): Promise<boolean> {
  const entrees = listZipEntries(buffer)
  const traces = entreesDeTrace(entrees)
  const interieures = descendre ? archivesInterieures(entrees) : []
  if ([...traces, ...interieures].some((e) => e.chiffree)) {
    throw new ZipError(
      'cette archive est protégée par un mot de passe. Extrayez-la, puis déposez les fichiers.',
    )
  }
  const { noms, autresSports, sportDit, avis } = await lireLExport(buffer, entrees, traces)
  if (avis !== null && !ecartees) sortie.avis.push(`${archive} : ${avis}`)
  // Triées avant la boucle : l'avancement comptait les écartées (#963).
  const aLire = traces.flatMap((entree, index) => {
    const sport = autresSports[index] ?? null
    if ((sport !== null) !== ecartees) return []
    return [{ entree, nom: noms[index] ?? entree.name, sport, dit: sportDit[index] === true }]
  })
  for (const [index, { entree, nom, sport, dit }] of aLire.entries()) {
    avancement(nom, index, aLire.length)
    await pauseRendu()
    try {
      const contenu = await readZipEntry(buffer, entree)
      const extrait = new File([contenu as BlobPart], nom)
      sortie.fichiers.push(extrait)
      sortie.extraits.add(extrait)
      if (dit) sortie.sportDit.add(extrait)
      if (sport !== null) sortie.autresSports.set(extrait, sport)
    } catch (error) {
      sortie.erreurs.push(refus(nom, error, 'extraction impossible.'))
    }
  }
  let trouve = traces.length > 0
  for (const [index, entree] of interieures.entries()) {
    avancement(entree.name, index, interieures.length)
    await pauseRendu()
    try {
      // Le plafond d'un gzip déposé seul, pour la même raison : un ZIP ne
      // rétrécit presque pas dans un autre, la mémoire suit ce qu'on a choisi.
      const contenu = await readZipEntry(buffer, entree, {
        tailleMax: plafondDUnGzip(buffer.byteLength),
      })
      const dedans = new Uint8Array(contenu).buffer
      if (await ouvrir(entree.name, dedans, sortie, avancement, { descendre: false, ecartees })) trouve = true
    } catch (error) {
      sortie.erreurs.push(refus(entree.name, error, 'archive illisible.'))
      trouve = true // l'erreur ci-dessus dit déjà pourquoi il n'y a rien
    }
  }
  return trouve
}
