import { itineraryCoords } from '../core/mapdata.ts'
import type { Itinerary } from '../core/types.ts'
import { useAppStore } from '../store/appStore.ts'
import { BoutonEmporter } from './BoutonEmporter.tsx'
import { BoutonExporterGpx } from './BoutonExporterGpx.tsx'
import { BoutonObjectif } from './BoutonObjectif.tsx'
import { DeclarerParcouru } from './DeclarerParcouru.tsx'
import styles from './ActionsDeLaFiche.module.css'

/**
 * Les actions de la fiche, en trois rangs (issue #735).
 *
 * Elles étaient six, dont cinq au même dessin, et la première inclinait la
 * carte : un réglage passait avant tout ce qu'on vient faire ici.
 *
 * 1. **emporter**, seul bouton plein : c'est ce qu'on fait d'une randonnée
 *    qu'on vient de choisir, et la seule action qui demande du réseau, donc
 *    la seule qu'on ne rattrape pas une fois sur place ;
 * 2. la suivre, ou dire qu'on l'a faite ;
 * 3. des liens : l'exporter, l'imprimer, incliner la carte.
 *
 * Quel bouton est le premier est un jugement de présentation (§2). Un réseau
 * de sentiers (#911) ne s'emporte pas : il n'a pas d'action pleine, plutôt
 * qu'une promue pour remplir la place.
 */
export function ActionsDeLaFiche({
  itin,
  itineraryId,
  reseau,
}: {
  itin: Itinerary
  itineraryId: number
  reseau: boolean
}) {
  const view3D = useAppStore((s) => s.view3D)
  const toggleView3D = useAppStore((s) => s.toggleView3D)
  return (
    <div className={styles.actions} data-testid="fiche-actions">
      {/* Ni emport, ni « je l'ai fait », ni fichier GPX pour un réseau
          (#911) : 1 600 km d'un clic, ou 540 Mo de tuiles, ne servent
          personne. `key` : changer d'itinéraire remonte le bouton, ce qui
          recalcule son corridor et oublie le téléchargement précédent. */}
      {!reseau && (
        <BoutonEmporter
          key={itineraryId}
          coords={itineraryCoords(itin)}
          itineraryId={itineraryId}
        />
      )}
      <div className={styles.suivre}>
        <BoutonObjectif
          itineraryId={itineraryId}
          testId="itinerary-detail-objectif"
        />
        {/* Issue #158 : sans trace GPX, « je l'ai fait » n'existait pas. */}
        {!reseau && (
          <DeclarerParcouru
            key={`declare-${String(itineraryId)}`}
            itineraryId={itineraryId}
          />
        )}
      </div>
      <div className={styles.liens}>
        {!reseau && <BoutonExporterGpx itin={itin} />}
        {/*
          La feuille d'impression existait depuis le 28/08 et rien ne le
          disait (issue #369). Une fonction qu'on ne découvre qu'en devinant
          Ctrl+P n'est pas une fonction livrée — et c'est Jeanine, 76 ans, qui
          n'a jamais eu de smartphone, que celle-ci servait en premier.

          `window.print()` et rien de plus : la mise en page est entièrement
          dans le bloc `@media print` de `src/index.css`.
        */}
        <button
          type="button"
          className="btn-link"
          data-testid="itinerary-detail-imprimer"
          onClick={() => {
            window.print()
          }}
        >
          Imprimer cette fiche
        </button>
        <button
          type="button"
          className="btn-link"
          aria-pressed={view3D}
          data-testid="detail-3d-toggle"
          onClick={toggleView3D}
        >
          {view3D ? 'Remettre à plat' : 'Incliner la carte'}
        </button>
      </div>
    </div>
  )
}
