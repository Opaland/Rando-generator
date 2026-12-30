import { useState } from 'react'
import { garderLeFocusDeLaDeclaration } from '../lib/focusSuivant.ts'
import { useAppStore } from '../store/appStore.ts'
import { ConfirmDeleteButton } from './ConfirmDeleteButton.tsx'
import styles from './DeclarerParcouru.module.css'
import { dateAffichee, jourLocal } from '../core/valeurLue.ts'
import { useHorloge } from '../lib/useHorloge.ts'

/**
 * « Je l'ai fait » — cocher un itinéraire sans trace GPX (issue #158).
 *
 * Sylvie n'a aucun fichier : ses quinze PR sont dans sa tête. Sans ce bouton,
 * l'application lui reste inutilisable de bout en bout — et c'est le profil
 * le plus nombreux.
 *
 * Ce que ce composant ne fait **pas**, et c'est le point délicat de l'issue :
 * il ne touche pas au pourcentage mesuré. Ce qui est coché ici est rangé à
 * côté du matching, jamais dedans ; le tableau de bord l'affiche en toutes
 * lettres comme un chiffre d'une autre nature.
 *
 * La date est facultative, et « je ne sais plus quand » est une réponse
 * complète, pas une donnée manquante : c'est pour cela qu'on peut valider
 * sans rien saisir.
 */
export function DeclarerParcouru({ itineraryId }: { itineraryId: number }) {
  const parcoursDeclares = useAppStore((s) => s.parcoursDeclares)
  const declarer = useAppStore((s) => s.declarerParcours)
  const retirer = useAppStore((s) => s.retirerParcoursDeclare)
  const [saisieOuverte, setSaisieOuverte] = useState(false)
  const [date, setDate] = useState('')
  // L'heure du montage suffit pour borner le champ : pas besoin d'un
  // battement par seconde pour savoir quel jour on est.
  const maintenant = useHorloge(false)

  const declaration = parcoursDeclares.find(
    (d) => d.itineraryId === itineraryId,
  )

  if (declaration) {
    const quand = dateAffichee(declaration.date)
    return (
      <div className={styles.bloc} data-testid="declare-etat" onClickCapture={garderLeFocusDeLaDeclaration}>
        <p className={styles.fait}>
          <strong>Vous avez déclaré avoir fait cet itinéraire</strong>
          {quand ? ` le ${quand}` : ''}.
        </p>
        <p className={styles.aide}>
          Déclaré, pas mesuré : ce parcours n’entre pas dans votre pourcentage
          et n’apparaît pas dans les tronçons restants.
        </p>
        {/* La même voie que « Mes sorties », confirmation comprise : un
            double-clic sur « Valider » faisait apparaître ce bouton sous le
            curseur, et le second clic retirait la déclaration (#551). */}
        <ConfirmDeleteButton
          label="Retirer cette déclaration"
          texte="Retirer cette déclaration"
          testId="declare-retirer"
          focusTenu
          onConfirm={() => {
            void retirer(itineraryId)
          }}
        />
      </div>
    )
  }

  if (!saisieOuverte) {
    return (
      <div className={styles.bloc} data-testid="declare-bloc" onClickCapture={garderLeFocusDeLaDeclaration}>
        <button
          type="button"
          className="btn-secondary"
          data-testid="declare-ouvrir"
          onClick={() => {
            setSaisieOuverte(true)
          }}
        >
          Je l’ai déjà fait
        </button>
        <p className={styles.aide}>
          Sans enregistrement GPS. Ce sera compté à part de votre pourcentage mesuré.
        </p>
      </div>
    )
  }

  return (
    <div className={styles.bloc} onClickCapture={garderLeFocusDeLaDeclaration}>
      <label className={styles.champ} htmlFor="declare-date">
        Quand, à peu près ? (facultatif)
      </label>
      <input
        id="declare-date"
        type="date"
        className={styles.date}
        data-testid="declare-date"
        value={date}
        max={jourLocal(maintenant)}
        onChange={(e) => {
          setDate(e.target.value)
        }}
      />
      <div className={styles.actions}>
        <button
          type="button"
          className="btn-secondary"
          data-testid="declare-valider"
          onClick={() => {
            void declarer(itineraryId, date === '' ? null : date)
            setSaisieOuverte(false)
          }}
        >
          {date === '' ? 'Valider sans date' : 'Valider'}
        </button>
        <button
          type="button"
          className="btn-link"
          data-testid="declare-annuler"
          onClick={() => {
            setSaisieOuverte(false)
            setDate('')
          }}
        >
          Annuler
        </button>
      </div>
    </div>
  )
}
