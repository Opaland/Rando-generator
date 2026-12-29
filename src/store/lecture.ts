import { GpxError, parseGpx, type ParsedGpx } from '../core/gpx.ts'
import { pourquoiIllisible } from '../core/contenuIllisible.ts'
import { looksLikeFit, parseFit } from '../core/fit.ts'
import { looksLikeTcx, parseTcx } from '../core/tcx.ts'
import {
  GeoJsonError,
  looksLikeGeoJson,
  parseGeoJsonTrails,
  sourceDeclaree,
  type GeoJsonTrail,
} from '../core/geojson.ts'
import type { SourceItineraire } from '../core/types.ts'
import {
  ZipError,
  entreesDeTrace,
  listZipEntries,
  looksLikeZip,
  looksLikeGzip,
  readZipEntry,
  racineDUnExportStrava,
  type ZipEntry,
} from '../core/zip.ts'
import { sansGzip } from './gzipSeul.ts'
import { lireLExportStrava, type LectureDeLExport } from '../core/activitesStrava.ts'

/**
 * Lire ce qu'on dépose : archives, traces, couches d'itinéraires.
 *
 * Sorti d'`appStore.ts` à la revue globale du 23/08, où la dette de ce
 * fichier a été mesurée à **+48 %** depuis l'ouverture de #155 — 2 316 lignes
 * contre 1 566. Ces quatre fonctions n'y avaient rien à faire : aucune ne
 * touche à `set` ni à `get`, elles prennent des fichiers et rendent des
 * données. Ce sont les seules du magasin dont c'était vrai, et c'est
 * précisément pour cela qu'elles sortent en premier — l'extraction est
 * mécanique, donc sans risque de changer un comportement au passage.
 *
 * Ce qui reste dans le magasin est ce qui a besoin de l'état : les actions
 * d'import elles-mêmes, qui orchestrent ces lectures.
 */

/** Rend la main au navigateur le temps d'un rendu. */
async function pauseRendu(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0))
}

/**
 * Lit un fichier de trace, GPX ou FIT. Le format est reconnu à la signature
 * du contenu, pas à l'extension : une montre qui nomme mal son export reste
 * lisible, et un fichier renommé en .fit ne trompe personne.
 */
export async function parseTraceFile(file: File): Promise<ParsedGpx> {
  return analyserTrace(await file.arrayBuffer())
}

function analyserTrace(buffer: ArrayBuffer): ParsedGpx {
  if (looksLikeFit(buffer)) {
    const fit = parseFit(buffer)
    return {
      points: fit.points,
      elevations: fit.elevations,
      date: fit.date,
      pointsHorsLimites: fit.pointsHorsLimites,
      times: fit.times,
      hdops: fit.hdops,
      sports: fit.sports,
      precisionsMetres: fit.precisionsMetres,
    }
  }
  // Le format est reconnu au contenu, pas à l'extension : un fichier renommé
  // reste lisible, et un fichier mal nommé ne fait pas échouer l'import.
  const texte = new TextDecoder().decode(buffer)
  if (looksLikeTcx(texte)) return parseTcx(texte, new DOMParser())
  // Ni FIT ni TCX : le lecteur GPX ne doit recevoir que ce qui ressemble à
  // du XML, sans quoi son message parle d'un export GPX à un ZIP vide (#567).
  const illisible = pourquoiIllisible(buffer, texte)
  if (illisible) throw new GpxError(illisible)
  return parseGpx(texte, new DOMParser())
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

/**
 * Remplace chaque archive déposée par les traces qu'elle contient.
 *
 * C'est ce qui tient lieu de connecteur Strava ou Garmin : l'utilisateur
 * exporte ses données chez eux et dépose l'archive ici (issue #89). Ce qui
 * n'est pas une trace — CSV de profil, photos, métadonnées macOS — est
 * ignoré sans être compté comme une erreur : ce sont des fichiers qui ne
 * nous concernent pas, pas des fichiers ratés.
 */
export async function developperArchives(
  fichiers: File[],
  avancement: (nom: string, faits: number, total: number) => void,
): Promise<{
  fichiers: File[]
  erreurs: string[]
  avis: string[]
  /** Ceux dont `activities.csv` a dit le sport : il l'emporte sur le fichier. */
  sportDit: Set<File>
}> {
  const sortie: File[] = []
  const erreurs: string[] = []
  const lesAvis: string[] = []
  const dejaTries = new Set<File>()
  for (const depose of fichiers) {
    let fichier = depose
    let buffer: ArrayBuffer
    try {
      buffer = await fichier.arrayBuffer()
    } catch {
      erreurs.push(
        `${fichier.name} : lecture impossible. Si le fichier est très lourd, essayez depuis un ordinateur.`,
      )
      continue
    }
    // Un `export.zip.gz` est une archive : le test ZIP se fait après (#985).
    if (looksLikeGzip(buffer)) {
      try {
        fichier = await sansGzip(fichier, buffer)
        buffer = await fichier.arrayBuffer()
      } catch (error) {
        const dit = error instanceof GpxError ? error.message : 'lecture impossible.'
        erreurs.push(`${depose.name} : ${dit}`)
        continue
      }
    }
    if (!looksLikeZip(buffer)) {
      sortie.push(fichier)
      continue
    }
    try {
      const entrees = listZipEntries(buffer)
      const traces = entreesDeTrace(entrees)
      if (traces.length === 0) {
        erreurs.push(
          `${fichier.name} : aucun fichier GPX, FIT ou TCX dans cette archive.`,
        )
        continue
      }
      const { noms, gardes, sportDit, avis } = await lireLExport(buffer, entrees, traces)
      if (avis !== null) lesAvis.push(`${fichier.name} : ${avis}`)
      for (const [index, entree] of traces.entries()) {
        if (gardes[index] === false) continue
        const nom = noms[index] ?? entree.name
        avancement(nom, index, traces.length)
        await pauseRendu()
        try {
          const contenu = await readZipEntry(buffer, entree)
          const extrait = new File([contenu as BlobPart], nom)
          sortie.push(extrait)
          if (sportDit[index]) dejaTries.add(extrait)
        } catch (error) {
          erreurs.push(
            error instanceof ZipError
              ? `${nom} : ${error.message}`
              : `${nom} : extraction impossible.`,
          )
        }
      }
    } catch (error) {
      erreurs.push(
        error instanceof ZipError
          ? `${fichier.name} : ${error.message}`
          : `${fichier.name} : archive illisible.`,
      )
    }
  }
  return { fichiers: sortie, erreurs, avis: lesAvis, sportDit: dejaTries }
}

/**
 * Lit un fichier d'itinéraires déposé dans « Mes itinéraires ».
 *
 * Un GeoJSON de sentiers — un PDIPR départemental, par exemple — décrit
 * plusieurs itinéraires d'un coup, là où un GPX n'en porte qu'un. Le format
 * est reconnu au contenu, pas à l'extension.
 */
export async function lireItineraires(depose: File): Promise<{
  trails: GeoJsonTrail[]
  pointsHorsLimites: number
  /**
   * Provenance déclarée par le fichier, quand il en déclare une (issue #87).
   * Portée jusqu'à l'export GPX : la Licence Ouverte l'exige, et le fichier
   * circulera hors d'ici.
   */
  source: SourceItineraire | null
}> {
  // Une seule lecture : trois tenaient en mémoire un fichier lourd (#1038).
  const recu = await depose.arrayBuffer()
  const file = await sansGzip(depose, recu)
  const buffer = file === depose ? recu : await file.arrayBuffer()
  if (!looksLikeFit(buffer)) {
    const texte = new TextDecoder().decode(buffer)
    if (looksLikeGeoJson(texte)) {
      let donnees: unknown
      try {
        donnees = JSON.parse(texte)
      } catch {
        throw new GeoJsonError('Ce fichier n’est pas un JSON valide.')
      }
      return {
        trails: parseGeoJsonTrails(donnees),
        pointsHorsLimites: 0,
        source: sourceDeclaree(donnees),
      }
    }
  }
  const trace = analyserTrace(buffer)
  // La source que le fichier déclare, s'il en déclare une (#557). Ce
  // `null` était justifié par « un tracé qu'on a dessiné ou relevé
  // soi-même : rien à attribuer » — sur l'écran qui propose d'y déposer un
  // cartoguide ou un Visorando, et pour un export de Sentiers qui porte
  // l'ODbL.
  return {
    trails: [{ name: null, lines: [trace.points] }],
    pointsHorsLimites: trace.pointsHorsLimites,
    source: trace.source ?? null,
  }
}