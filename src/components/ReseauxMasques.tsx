import type { Network } from '../core/types.ts'
import { parSelecteur, rendreLeFocusA } from '../lib/focusSuivant.ts'
import { direLesMasques } from '../lib/reseauxMasques.ts'
import { useReseauxVisibles } from '../store/reseauxVisibles.ts'
import styles from './MapLegend.module.css'

/**
 * « 3 GR masqués — afficher », sur la carte (#759, décision du 29/12).
 *
 * La seule annonce vivait dans l'onglet « Progression » : au téléphone, on
 * regardait la carte et on concluait « pas de GR ici ».
 *
 * Dans la légende, et non posée à côté : les cadrages mesurent sa hauteur
 * (`map/ceQuiRecouvre.ts`), donc rien ne se cadre sous cette ligne.
 */
export function ReseauxMasques({
  masques,
}: {
  masques: readonly { network: Network; nombre: number }[]
}) {
  const afficher = useReseauxVisibles((s) => s.afficherTousLesReseaux)
  if (masques.length === 0) return null
  const { compte, participe } = direLesMasques(masques)
  return (
    <button
      type="button"
      className={`btn-link ${styles.masques}`}
      data-testid="carte-masques"
      onClick={() => {
        // La ligne part avec le geste : le focus va à la carte, où les
        // réseaux viennent d'apparaître, plutôt que sur `BODY`.
        rendreLeFocusA(parSelecteur('.maplibregl-canvas'))
        afficher()
      }}
    >
      {compte} {participe} — <span className={styles.afficher}>afficher</span>
    </button>
  )
}
