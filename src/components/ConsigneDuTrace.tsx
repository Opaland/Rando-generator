import { useMemo } from 'react'
import { compteDeFermes, fermesSurLeTrace } from '../core/fermeture.ts'
import { useAppStore } from '../store/appStore.ts'
import { Avis } from './Avis.tsx'
import styles from './RouteDrawer.module.css'

/**
 * La consigne du tracé, ou l'avertissement quand il emprunte un tronçon marqué
 * fermé (#1121) : dit, pas contourné.
 *
 * L'un prend la place de l'autre, au jugement (§2) : ajouté dessous, l'avis
 * poussait « Enregistrer » hors du panneau à 390 px, et à 1 024 en gros texte.
 * Qui a déjà un tracé sait poser une étape.
 */
export function ConsigneDuTrace() {
  const trace = useAppStore((s) => s.drawPath)
  const balises = useAppStore((s) => s.itineraries)
  const perso = useAppStore((s) => s.customItineraries)
  const combien = useMemo(
    () => fermesSurLeTrace(trace, [...balises, ...perso]).length,
    [trace, balises, perso],
  )
  // La région existe avant l'avis : sans elle, il arriverait sans être annoncé.
  return (
    <div role="status">
      {combien === 0 ? (
        <p className={styles.hint}>
          Posez des étapes sur la carte : le tracé suit les chemins affichés
          entre elles.
        </p>
      ) : (
        <Avis ton="attention" mot={compteDeFermes(combien)} testId="route-drawer-ferme">
          {' '}
          dans OpenStreetMap, sur ce tracé.
        </Avis>
      )}
    </div>
  )
}
