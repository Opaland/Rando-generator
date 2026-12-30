import { useMemo } from 'react'
import { texteDeGrAAfficher } from '../core/faitsDeGr.ts'
import { attributionDe, buildGpxDocument, gpxFilename } from '../core/gpxExport.ts'
import { avertissementDeFermeture, etatDesFermetures } from '../core/fermeture.ts'
import { itineraryCoords } from '../core/mapdata.ts'
import {
  couchagesDeLItineraire,
  DEFAULT_STAGE_METERS,
  etapesCalees,
  waypointsDesEtapes,
} from '../core/stages.ts'
import type { SourcePois } from '../core/poisEmportes.ts'
import type { Itinerary, PointOfInterest, Sample } from '../core/types.ts'
import { downloadTextFile } from '../lib/download.ts'
import { displayName, formatKm, formatPct } from '../lib/format.ts'
import { useRavitaillement } from '../lib/useRavitaillement.ts'
import { useTextesDeNuit } from '../lib/useTextesDeNuit.ts'
import { TexteDeLaNuit } from './TexteDeLaNuit.tsx'
import { useAppStore } from '../store/appStore.ts'
import { ProgressBalise } from './ProgressBalise.tsx'
import styles from './ItineraryDetail.module.css'

/**
 * La section « Étapes » d'une fiche (#161), avec le texte écrit la nuit sur
 * ce découpage quand il existe et que ses nombres s'y retrouvent (#796).
 */
export function EtapesDeLItineraire({
  itin,
  samples,
  poisBruts,
  poisLoading,
  poisSource,
}: {
  itin: Itinerary
  samples: Sample[]
  poisBruts: PointOfInterest[]
  poisLoading: boolean
  poisSource: SourcePois
}) {
  // Un long GR ne se lit pas en un seul pourcentage : on le découpe en
  // étapes calculées (les découpages des topo-guides sont éditoriaux, donc
  // hors de portée — cf. src/core/stages.ts).
  /*
    Les coupures se calent sur les couchages quand il y en a (issue #161).

    Une étape est décidée par l'endroit où l'on dort, pas par le kilomètre :
    un découpage tous les 22 km qui fait dormir à 4 km d'un refuge est
    inutilisable sur le terrain. Quand aucun couchage n'est connu dans la
    fenêtre, la coupure reste au kilomètre — et la fiche le dit, plutôt que
    de laisser croire qu'elle a été choisie.

    Le mot employé à l'écran est « couchage » et non « refuge », depuis que
    les gîtes d'étape comptent : sur le chemin de Saint-Jacques, dire
    « calée sur un refuge » aurait été faux à chaque coupure.
  */
  const focusOnBounds = useAppStore((s) => s.focusOnBounds)
  const couchages = couchagesDeLItineraire(itin, poisBruts)
  const etapes = etapesCalees(itin, samples, couchages, DEFAULT_STAGE_METERS)
  const nombreDeCoupuresCalees = etapes.filter((e) => e.couchage !== null).length
  const textes = useTextesDeNuit('gr-etapes', etapes.length > 0)
  // Ni pendant la recherche des points (les étapes bougeraient), ni quand elle
  // a échoué : sans couchages, le texte contredirait la fiche.
  const pret = !poisLoading && poisSource !== 'aucune'
  // Recalculer les faits coûte : pas à chaque position GPS reçue.
  const texte = useMemo(
    () => (pret ? texteDeGrAAfficher(textes, itin, poisBruts) : null),
    [pret, textes, itin, poisBruts],
  )
  const ravitaillement = useRavitaillement(itin, etapes)
  if (etapes.length === 0) return null

  return (
    <section className={styles.section} aria-labelledby="stages-title">
              <h3 id="stages-title" className={`titre-3 ${styles.sectionTitle}`}>
                Étapes
              </h3>
              <p className={styles.hint} data-testid="etapes-explication">
                {nombreDeCoupuresCalees > 0
                  ? `Découpage calculé en tranches d’environ ${String(
                      Math.round(DEFAULT_STAGE_METERS / 1_000),
                    )} km, ${
                      nombreDeCoupuresCalees > 1
                        ? `dont ${String(nombreDeCoupuresCalees)} coupures calées`
                        : 'dont une coupure calée'
                    } sur un couchage — ce ne sont pas les étapes d’un topo-guide.`
                  : poisLoading
                    ? `Découpage régulier calculé par l’application, en tranches d’environ ${String(
                        Math.round(DEFAULT_STAGE_METERS / 1_000),
                      )} km — ce ne sont pas les étapes d’un topo-guide. Recherche des couchages en cours…`
                    : `Découpage régulier calculé par l’application, en tranches d’environ ${String(
                        Math.round(DEFAULT_STAGE_METERS / 1_000),
                      )} km — ce ne sont pas les étapes d’un topo-guide. Aucun couchage connu près des coupures : elles tombent au kilomètre.`}
              </p>
              <p className={styles.hint} data-testid="etapes-ravitaillement">
                {ravitaillement
                  ? 'Ravitaillement : les commerces à moins d’un kilomètre de l’étape, à vol d’oiseau. OpenStreetMap ne les connaît pas tous, et ne sait pas s’ils sont ouverts.'
                  : 'Pour savoir quelle étape ravitaille, cherchez les commerces dans « Au village », plus bas.'}
              </p>
              {/*
                Le plan sort de l'application (issue #161). Un seul fichier, à
                waypoints : une montre en avale un, le tracé reste entier, et les
                coupures se lisent dessus. Vingt fichiers demanderaient vingt
                gestes et perdraient la continuité.
              */}
              <button
                type="button"
                className="btn-secondary"
                data-testid="etapes-export"
                onClick={() => {
                  const label = displayName(itin)
                  downloadTextFile(
                    gpxFilename(`${label} etapes`),
                    buildGpxDocument({
                      name: `${label} — ${String(etapes.length)} étapes`,
                      coords: itineraryCoords(itin),
                      attribution: attributionDe(itin),
                      createdAt: new Date().toISOString(),
                      waypoints: waypointsDesEtapes(etapes),
                      avertissement: avertissementDeFermeture(
                        etatDesFermetures(itin, useAppStore.getState().itineraries),
                      ),
                    }),
                  )
                }}
              >
                Exporter le découpage en GPX
              </button>
              <ol className={styles.stages} data-testid="detail-stages">
                {etapes.map((etape, rang) => (
                  <li key={etape.index}>
                    <button
                      type="button"
                      className={styles.stage}
                      onClick={() => {
                        focusOnBounds(etape.bounds)
                      }}
                    >
                      <span className={styles.stageName}>
                        Étape {etape.index}
                        <span className={styles.stageRange}>
                          {' '}
                          {formatKm(etape.startMeters)} →{' '}
                          {formatKm(etape.endMeters)}
                          {etape.couchage && ` · ${etape.couchage.nom}`}
                        </span>
                        {ravitaillement?.[rang] && (
                          <span className={styles.stageRavitaillement} data-testid="etape-ravitaillement">
                            {' '}
                            {ravitaillement[rang]}
                          </span>
                        )}
                      </span>
                      <ProgressBalise
                        pct={etape.pct}
                        network={itin.network}
                        label={`Progression étape ${etape.index}`}
                      />
                      <span className={styles.stagePct}>
                        {formatPct(etape.pct)}
                      </span>
                    </button>
                  </li>
                ))}
              </ol>
          <TexteDeLaNuit texte={texte} className={styles.hint} testid="texte-de-gr" />
                </section>
  )
}
