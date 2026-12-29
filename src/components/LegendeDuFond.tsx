import { ENCRE, GRIS_VERT } from '../lib/couleursPartagees.ts'
import { useFondParcouru } from '../store/comptageDuFond.ts'
import styles from './MapLegend.module.css'

/**
 * Le réseau du Département dans la légende de la carte (PDIPR, #87).
 *
 * Le libellé ne dit pas « balisé » : plusieurs producteurs ne publient que des
 * chemins ou des itinéraires inscrits (#857).
 *
 * « Compté à part » (#701) : ce réseau n'entre dans aucun pourcentage de la
 * zone, et le tableau de bord en compte le parcouru de son côté (#909) —
 * « non compté » serait donc faux.
 *
 * La seconde entrée n'existe que si le trait foncé est peint : la légende
 * ne nomme que ce qui est dessiné (`core/legende.ts`, constat U6). Sans
 * elle, le « parcouru » rouge de la ligne suivante était le seul nommé, et
 * un trait foncé épais restait sans explication (revue de design du 26/12).
 */
export function LegendeDuFond() {
  const parcouru = useFondParcouru((s) => s.parcouru.features.length > 0)
  return (
    <>
      <div className={styles.item} data-testid="legende-reseau-de-fond">
        <span className={styles.swatch} style={{ background: GRIS_VERT }} />
        réseau du Département, compté à part
      </div>
      {parcouru && (
        <div className={styles.item} data-testid="legende-fond-parcouru">
          <span className={styles.lineFond} style={{ background: ENCRE }} />
          ce que vous en avez parcouru
        </div>
      )}
    </>
  )
}
