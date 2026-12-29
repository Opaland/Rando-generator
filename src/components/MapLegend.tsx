import { contenuLegende } from '../core/legende.ts'
import { comptesMasques } from '../core/lisibilite.ts'
import { useAppStore } from '../store/appStore.ts'
import {
  NETWORK_COLORS,
  NETWORK_EXPLANATIONS,
  NETWORK_LABELS,
  NETWORK_TIRETS,
} from '../lib/networkDisplay.ts'
import {
  TERRAIN_COLORS,
  TERRAIN_LABELS,
  TERRAIN_TIRETS,
} from '../lib/revetementDisplay.ts'
import { LegendeDuFond } from './LegendeDuFond.tsx'
import { ReseauxMasques } from './ReseauxMasques.tsx'
import { useReseauDeFond } from '../store/reseauDeFond.ts'
import { useReseauxVisibles } from '../store/reseauxVisibles.ts'
import styles from './MapLegend.module.css'

/**
 * Légende de carte : elle ne nomme que ce qui est dessiné.
 *
 * Elle affichait les cinq réseaux et les deux états en permanence. Mesuré sur
 * un téléphone : 100 px sur les 350 de carte visible, soit 28 %, et en haut —
 * là où le tracé se trouve après un cadrage. Six entrées, dont la moitié ne
 * concernait pas la zone affichée (AUDIT_UX.md, constat U6).
 *
 * Ce qu'elle montre est décidé dans `core/legende`, où cela s'éprouve sans
 * DOM. Ici, il ne reste que le rendu.
 */
export function MapLegend() {
  const itineraires = useAppStore((s) => s.itineraries)
  const itinerairesPerso = useAppStore((s) => s.customItineraries)
  const aDesTraces = useAppStore((s) => s.tracks.length > 0)
  const itineraireRegarde = useAppStore((s) => s.detailItineraryId)
  const reseauDeFond = useReseauDeFond((s) => s.reseau.features.length > 0)
  const reseauxVisibles = new Set(useReseauxVisibles((s) => s.reseauxVisibles))
  const traceEnCours = useAppStore((s) => s.drawMode)
  const contenu = contenuLegende({
    itineraires,
    itinerairesPerso,
    aDesTraces,
    reseauxVisibles,
    itineraireRegarde,
    reseauDeFond,
  })

  // Fiche ouverte ou tracé en cours : on regarde autre chose, et la ligne
  // prendrait 44 px à ce qui reste de carte au téléphone (#759).
  const masques =
    itineraireRegarde === null && !traceEnCours
      ? comptesMasques(itineraires, reseauxVisibles)
      : []

  // Rien à nommer : pas de cadre vide posé sur la carte.
  if (contenu.vide && masques.length === 0) return null

  return (
    <div className={styles.legend} data-testid="map-legend">
      {contenu.reseaux.length > 0 && (
        <ul className={styles.networks}>
          {contenu.reseaux.map((network) => (
            <li
              key={network}
              className={styles.item}
              // Une explication au survol : elle ne prend pas de place sur une
              // carte déjà chargée, et se trouve là où la question se pose
              // (issue #145). La version longue est dans « À propos ».
              title={NETWORK_EXPLANATIONS[network]}
              data-reseau={network}
            >
              <span
                className={styles.swatch}
                style={{
                  background: NETWORK_TIRETS.includes(network)
                    ? `repeating-linear-gradient(90deg, ${NETWORK_COLORS[network]} 0 4px, transparent 4px 8px)`
                    : NETWORK_COLORS[network],
                }}
              />
              {NETWORK_LABELS[network]}
            </li>
          ))}
        </ul>
      )}
      {contenu.terrains.length > 0 && (
        /*
          Le terrain, nommé seulement quand la bande est là.

          Elle n'existe que pour l'itinéraire dont la fiche est ouverte, et
          la règle de ce module ne bouge pas : la légende ne nomme que ce qui
          est dessiné. Nommer les cinq familles en permanence referait le
          constat U6.

          « Autre » porte le motif tireté, pas seulement sa teinte : la
          distinction doit tenir sans la couleur, et le témoin de la légende
          doit ressembler à ce qui est peint sur la carte.
        */
        <ul className={styles.terrains} data-testid="legende-terrain">
          {contenu.terrains.map((famille) => (
            <li key={famille} className={styles.item} data-famille={famille}>
              <span
                className={styles.bande}
                style={{
                  background: TERRAIN_TIRETS.includes(famille)
                    ? `repeating-linear-gradient(90deg, ${String(TERRAIN_COLORS[famille])} 0 4px, transparent 4px 8px)`
                    : (TERRAIN_COLORS[famille] ?? undefined),
                }}
              />
              {TERRAIN_LABELS[famille]}
            </li>
          ))}
        </ul>
      )}
      {contenu.reseauDeFond && <LegendeDuFond />}
      {contenu.etats && (
        <div className={styles.states} data-testid="legende-etats">
          <span className={styles.item}>
            <span className={styles.lineDone} />
            parcouru
          </span>
          <span className={styles.item}>
            <span className={styles.lineTodo} />
            restant
          </span>
        </div>
      )}
      <ReseauxMasques masques={masques} />
    </div>
  )
}
