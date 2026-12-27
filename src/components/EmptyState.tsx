import { useEffect, useRef, useState } from 'react'
import { useAppStore } from '../store/appStore.ts'
import { parTestId, rendreLeFocusA } from '../lib/focusSuivant.ts'
import { importerEtCadrer } from '../lib/importerEtCadrer.ts'
import styles from './EmptyState.module.css'

/**
 * Le guide a-t-il déjà été monté depuis le chargement de la page ? Seule sa
 * première apparition peut prendre le focus.
 */
let dejaMonte = false

/** Guide de premier lancement, affiché tant qu'aucune donnée n'est chargée. */
export function EmptyState() {
  const demarrerDemonstration = useAppStore((s) => s.demarrerDemonstration)
  const setGuideFerme = useAppStore((s) => s.setGuideFerme)
  const fermerGuide = () => setGuideFerme(true)
  const [prepare, setPrepare] = useState(false)
  const choisir = useRef<HTMLInputElement>(null)
  const refus = useAppStore((s) => s.importErrors)
  const carte = useRef<HTMLDivElement>(null)

  /*
    Au premier lancement, le guide prend le focus (#751) : sans cela, dix
    arrêts de tabulation précédaient « × », dont cinq peints sous lui.

    Deux conditions. Le démarrage doit être fini : le guide est rendu avant
    que la base réponde, et chez un habitué il prenait le focus puis
    disparaissait, la tabulation repartant du milieu de la page (relecture
    adverse). Et seule sa première apparition le prend : ramené ensuite par un
    geste — rappel, démonstration quittée, parfois avant la fin du démarrage —
    il n'arrache rien.
  */
  const demarrageFini = useAppStore((s) => s.demarrageFini)
  const [auLancement] = useState(() => !dejaMonte)
  useEffect(() => {
    dejaMonte = true
  }, [])
  useEffect(() => {
    if (!auLancement || !demarrageFini) return
    const actif = document.activeElement
    if (!actif || actif === document.body) carte.current?.focus({ preventScroll: true })
  }, [auLancement, demarrageFini])

  const fermer = () => {
    // Le guide part avec ce qui le ferme : le focus va au rappel qui le
    // rouvre (#752).
    rendreLeFocusA(parTestId('onboarding-rouvrir'))
    void fermerGuide()
  }

  return (
    <div className={styles.overlay} data-testid="onboarding">
      {/* Non modal : la carte et le panneau restent utilisables à côté. */}
      <div
        ref={carte}
        className={styles.card}
        role="dialog"
        aria-labelledby="guide-titre"
        tabIndex={-1}
        data-testid="guide-dialogue"
        onKeyDown={(evenement) => {
          if (evenement.key !== 'Escape') return
          // Pris ici : la carte ne doit pas désélectionner en plus.
          evenement.preventDefault()
          fermer()
        }}
      >
        {/*
          Fermer un guide qu'on a lu est un geste attendu. Il manquait : la
          surcouche restait tant qu'aucune donnée n'était chargée, c'est-à-dire
          exactement pendant qu'on voulait regarder la carte pour décider.
          Le rappel « Guide de démarrage » le rouvre — voir rappelGuideVisible.
        */}
        <button
          type="button"
          className={`btn-icon-close ${styles.fermer}`}
          data-testid="onboarding-fermer"
          aria-label="Fermer le guide de démarrage"
          onClick={fermer}
        >
          ×
        </button>
        <h2 id="guide-titre" className={`titre-1 ${styles.title}`}>Bienvenue sur Sentiers</h2>
        {/*
          Ce qui défile quand l'écran est court, et rien d'autre : le titre
          reste en haut, « Voir un exemple » reste en bas. Voir le
          commentaire de `.card` dans la feuille de style — c'est le seul
          arrangement trouvé qui tienne à la fois U1 (le bouton atteignable
          au premier lancement) et U4 (l'attribution jamais recouverte) sur
          un 360 × 640.
        */}
        <div className={`${styles.corps} ombres-defilement`} data-testid="guide-corps">
          <ol className={styles.steps}>
            {/* Repère de test : la première étape doit rester à l'écran.
                Un premier essai de mise en page l'avait réduite à zéro
                pixel sans qu'aucun test ne s'en aperçoive. */}
            <li data-testid="guide-etape-1">
              <strong>Choisissez une zone</strong> dans le panneau (ou un
              numéro d’itinéraire, comme « GR 20 ») : les itinéraires balisés
              d’OpenStreetMap s’affichent.
            </li>
            <li>
              {/* Même correction qu'au dépôt de traces : le geste qui marche
                  partout passe devant (AUDIT_UX.md, constat U12). Une
                  correction de texte se fait sur toutes les surfaces, et
                  celle-ci en avait deux (CLAUDE.md §3). */}
              <strong>Enregistrez votre sortie</strong>, ou ajoutez vos
              fichiers GPX — vos sorties passées, ou un parcours à faire dans
              « Mes itinéraires ».
            </li>
            <li>
              <strong>Lisez votre progression</strong> : carte colorée,
              pourcentages, kilomètres restants.
            </li>
          </ol>
          {/* Le téléphone neuf : le bouton de « Réglages » est replié, et
              l'affichage simple ne le montre pas (#1004). */}
          <p className={styles.restaurer}>
            Vous aviez déjà Sentiers ailleurs ?{' '}
            <button
              type="button"
              className="btn-link"
              data-testid="guide-restaurer"
              onClick={() => choisir.current?.click()}
            >
              Restaurer une sauvegarde
            </button>
          </p>
          <input
            ref={choisir}
            type="file"
            accept=".gz,.json,application/gzip,application/json"
            hidden
            onChange={(event) => {
              const fichiers = [...(event.target.files ?? [])]
              event.target.value = ''
              if (fichiers.length === 0) return
              // Seul le dernier refus compte ici : le guide n'a pas de « OK ».
              useAppStore.getState().clearImportErrors()
              void importerEtCadrer(fichiers)
            }}
          />
          {/* Le guide couvre le panneau, où ce refus s'affiche d'ordinaire. */}
          {refus.length > 0 && (
            <p ref={(p) => p?.scrollIntoView({ block: 'nearest' })} className={`avis avis-erreur ${styles.refus}`} role="alert" data-testid="guide-refus">
              {refus.join(' ')}
            </p>
          )}
          <p className={styles.demoAide}>
            L’exemple montre des boucles réelles de la Métropole de Lyon et
            trois sorties fictives, pour voir à quoi ressemblent les chiffres.
            Rien n’est enregistré.
          </p>
          <p className={styles.privacy}>
            Vos traces sont lues et gardées dans votre navigateur : elles ne
            partent nulle part. Les fonds de carte, eux, viennent de l’IGN —
            «&nbsp;À propos&nbsp;» dit exactement qui reçoit quoi.
          </p>
        </div>
        <button
          type="button"
          className={`btn-primary ${styles.demo}`}
          data-testid="voir-un-exemple"
          disabled={prepare}
          onClick={() => {
            setPrepare(true)
            void demarrerDemonstration().finally(() => {
              setPrepare(false)
            })
          }}
        >
          {prepare ? 'Préparation…' : 'Voir un exemple'}
        </button>
      </div>
    </div>
  )
}
