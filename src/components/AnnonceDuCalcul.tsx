import { useAppStore } from '../store/appStore.ts'
import { annonceDuCalculVisible } from '../core/annonceDuCalcul.ts'
import { Avis } from './Avis.tsx'
import styles from './Dashboard.module.css'

/** « Vos pourcentages ont changé », dit une fois, au-dessus d'eux (#1089). */
export function AnnonceDuCalcul() {
  const visible = useAppStore((s) =>
    annonceDuCalculVisible({
      traces: s.tracks,
      declarations: s.parcoursDeclares,
      demonstration: s.demonstration,
      lue: s.annonceCalculLue,
    }),
  )
  const setAnnonceCalculLue = useAppStore((s) => s.setAnnonceCalculLue)
  if (!visible) return null
  return (
    <Avis
      ton="neutre"
      signe="info"
      mot="Vos pourcentages ont pu changer."
      className={styles.celebration}
      testId="annonce-calcul"
      geste={
        <button
          type="button"
          className="btn-icon-close"
          aria-label="Masquer l’annonce du nouveau calcul"
          onClick={() => {
            void setAnnonceCalculLue(true)
          }}
        >
          ×
        </button>
      }
    >
      {' '}
      Depuis le 28 décembre 2026, chaque chemin compte pour sa
      longueur&nbsp;: l’écart se voit surtout sur les boucles de moins de
      5 km, et un itinéraire a pu gagner ou perdre son «&nbsp;bouclé&nbsp;».
      Vos sorties n’ont pas bougé.
    </Avis>
  )
}
