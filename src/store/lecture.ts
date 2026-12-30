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
import { segmentsDe } from '../core/segmentsDeTrace.ts'
import { texteDuFichier } from '../core/encodageDuTexte.ts'
import { sansGzip } from './gzipSeul.ts'

/**
 * Lire ce qu'on dépose : traces, couches d'itinéraires. Les archives sont
 * ouvertes par `archives.ts`.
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
      debutsDeSegment: fit.debutsDeSegment,
    }
  }
  // Le format est reconnu au contenu, pas à l'extension : un fichier renommé
  // reste lisible, et un fichier mal nommé ne fait pas échouer l'import.
  const texte = texteDuFichier(buffer)
  if (looksLikeTcx(texte)) return parseTcx(texte, new DOMParser())
  // Ni FIT ni TCX : le lecteur GPX ne doit recevoir que ce qui ressemble à
  // du XML, sans quoi son message parle d'un export GPX à un ZIP vide (#567).
  const illisible = pourquoiIllisible(buffer, texte)
  if (illisible) throw new GpxError(illisible)
  return parseGpx(texte, new DOMParser())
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
    const texte = texteDuFichier(buffer)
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
    // Un chemin par tronçon : reliés, le trait entre deux se dessinait et se
    // comptait — sur le « reste à parcourir » exporté d'ici, des kilomètres.
    trails: [{ name: null, lines: segmentsDe(trace) }],
    pointsHorsLimites: trace.pointsHorsLimites,
    source: trace.source ?? null,
  }
}
