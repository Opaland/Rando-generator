import { useEffect, useRef, useState } from 'react'
import { useAppStore } from '../store/appStore.ts'
import { useAPropos } from '../store/aPropos.ts'
import { parTestId, rendreLeFocusA } from '../lib/focusSuivant.ts'
import { useDeborde } from '../lib/deborde.ts'
import styles from './EmptyState.module.css'

/**
 * Le guide a-t-il déjà été monté depuis le chargement de la page ? Seule sa
 * première apparition peut prendre le focus.
 */
let dejaMonte = false

/**
 * Guide de premier lancement, affiché tant qu'aucune donnée n'est chargée, ou
 * rouvert depuis « À propos » (#767).
 */
export function EmptyState({
  onAjouterDesSorties,
  avecExemple,
}: {
  onAjouterDesSorties: () => void
  /** Faux quand des données sont là : l'exemple prendrait leur place à l'écran. */
  avecExemple: boolean
}) {
  const demarrerDemonstration = useAppStore((s) => s.demarrerDemonstration)
  const setGuideFerme = useAppStore((s) => s.setGuideFerme)
  const oublierLeGuide = useAPropos((s) => s.oublierLeGuide)
  const fermerGuide = () => {
    oublierLeGuide()
    return setGuideFerme(true)
  }
  const [prepare, setPrepare] = useState(false)
  const carte = useRef<HTMLDivElement>(null)
  const [poserLeCorps, deborde] = useDeborde()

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
    // rouvre (#752) — « À propos », quand des données ont remplacé ce rappel.
    // Écran bas, la feuille s'ouvre en grand et cache ce rappel : la poignée.
    rendreLeFocusA(
      parTestId(avecExemple ? 'onboarding-rouvrir' : 'about-open'),
      parTestId('sheet-handle'),
    )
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
        <div
          ref={poserLeCorps}
          className={`${styles.corps} ombres-defilement`}
          data-testid="guide-corps"
          /* Comme la fiche : un arrêt au clavier seulement quand il y a à
             faire défiler (WCAG 2.1.1, #1160). */
          role={deborde ? 'group' : undefined}
          aria-labelledby={deborde ? 'guide-titre' : undefined}
          tabIndex={deborde ? 0 : undefined}
        >
          {/* Ce qu'on obtient, avant comment on s'y prend (#914). */}
          <p className={styles.promesse} data-testid="guide-promesse">
            Voyez quels sentiers balisés vous avez déjà parcourus, et ce qu’il
            vous reste à découvrir.
          </p>
          <ol className={styles.steps}>
            {/* Repère de test : la première étape doit rester à l'écran.
                Un premier essai de mise en page l'avait réduite à zéro
                pixel sans qu'aucun test ne s'en aperçoive. */}
            <li data-testid="guide-etape-1">
              Dans l’onglet Carte, <strong>choisissez une zone</strong> ou un
              numéro comme «&nbsp;GR&nbsp;20&nbsp;».
            </li>
            <li>
              Dans <strong>Sorties › Mes sorties</strong>, ajoutez vos fichiers
              GPX ou votre export Strava. «&nbsp;Enregistrer une sortie&nbsp;»
              la note en marchant.
            </li>
            <li>
              Dans l’onglet Progression, <strong>lisez ce que vous avez
              parcouru</strong>, en kilomètres et en pourcentage.
            </li>
          </ol>
          {avecExemple && (
            <p className={styles.demoAide}>
              L’exemple montre de vraies boucles autour de Lyon et trois sorties
              fictives. Rien n’est enregistré.
            </p>
          )}
          <p className={styles.privacy}>
            Vos sorties restent dans votre navigateur : leurs points GPS ne
            partent nulle part. Le fond de carte, lui, vient de l’IGN —
            «&nbsp;À&nbsp;propos&nbsp;» dit exactement qui reçoit quoi.
          </p>
        </div>
        <div className={styles.actions}>
          {avecExemple && (
            <button
              type="button"
              className={`btn-primary ${styles.demo}`}
              data-testid="voir-un-exemple"
              disabled={prepare}
              onClick={() => {
                setPrepare(true)
                void demarrerDemonstration().finally(() => {
                  setPrepare(false)
                  // Le guide part avec le bouton, le focus restait sur BODY (#887).
                  // Exemple raté, il revient au bouton. Et plus rien une fois
                  // l'exemple quitté : `DemoBanner` rend alors le focus lui-même.
                  const enCours = useAppStore.getState().demonstration
                  const vers = (id: string) => () =>
                    useAppStore.getState().demonstration === enCours ? parTestId(id)() : null
                  if (enCours) rendreLeFocusA(vers('demo-quitter'), vers('sheet-handle'))
                  else rendreLeFocusA(vers('voir-un-exemple'))
                })
              }}
            >
              {prepare ? 'Préparation…' : 'Voir un exemple'}
            </button>
          )}
          <button
            type="button"
            className="btn-secondary"
            data-testid="guide-ajouter-sorties"
            onClick={() => {
              void fermerGuide()
              onAjouterDesSorties()
            }}
          >
            Ajouter mes sorties
          </button>
        </div>
      </div>
    </div>
  )
}
