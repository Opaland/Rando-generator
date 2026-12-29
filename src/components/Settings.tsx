import { useEffect, useRef, useState } from 'react'
import { COMPLETION_CHOICES } from '../core/milestones.ts'
import {
  NIVEAUX_TOLERANCE,
  niveauDesMetres,
} from '../core/tolerance.ts'
import { useAppStore } from '../store/appStore.ts'
import { TOLERANCE_MAX, TOLERANCE_MIN } from '../core/tolerance.ts'
import {
  creerReglageDiffere,
  type ReglageDiffere,
} from '../lib/reglageDiffere.ts'
import styles from './Settings.module.css'

/**
 * « Comptage » : ce qui décide d'un sentier parcouru (la tolérance, 25–100 m,
 * avec recalcul) et d'un itinéraire bouclé. Claude a sa propre section (#762).
 */
export function Settings() {
  const toleranceMeters = useAppStore((s) => s.toleranceMeters)
  const setTolerance = useAppStore((s) => s.setTolerance)
  const completionPct = useAppStore((s) => s.completionPct)
  const setCompletionPct = useAppStore((s) => s.setCompletionPct)
  const aDesDonnees = useAppStore(
    (s) => s.itineraries.length > 0 || s.tracks.length > 0,
  )
  // null = suivre l'état des données ; dès que l'utilisateur ouvre ou ferme
  // la section, c'est son choix qui prime. Elle reste repliée tant qu'aucune
  // zone ni trace n'est chargée (`aDesDonnees`) — le commentaire disait
  // « avant toute trace », mais une zone chargée suffit à l'ouvrir (#571).
  const [ouvert, setOuvert] = useState<boolean | null>(null)
  // Valeur en cours de réglage ; null = suivre la valeur du store.
  const [draft, setDraft] = useState<number | null>(null)
  // Petit délai pour ne pas recalculer à chaque cran du curseur. Le
  // brouillon et le minuteur vivent dans `lib/reglageDiffere`, où leurs
  // deux défauts de #569 sont tenus par des tests.
  // Créé dans l'effet, pas au rendu : sous `StrictMode`, l'effet est joué,
  // défait puis rejoué, et une instance démontée ne rendrait plus jamais la
  // main au magasin.
  const reglage = useRef<ReglageDiffere | null>(null)
  useEffect(() => {
    const instance = creerReglageDiffere({
      delaiMs: 250,
      ecrire: setTolerance,
      brouillon: setDraft,
    })
    reglage.current = instance
    return () => {
      instance.demonter()
    }
  }, [setTolerance])

  const shown = draft ?? toleranceMeters
  const niveauActuel = niveauDesMetres(shown)

  const onChange = (next: number) => {
    reglage.current?.changer(next)
  }

  return (
    <details
      className={styles.section}
      data-testid="settings"
      open={ouvert ?? aDesDonnees}
      onToggle={(e) => {
        setOuvert(e.currentTarget.open)
      }}
    >
      <summary className="acc-summary">
        <h2
          id="settings-title"
          data-testid="settings-title"
          className="titre-2"
        >
          Comptage
        </h2>
      </summary>
      <fieldset className={styles.fieldset}>
        <legend className={`titre-3 ${styles.legend}`}>
          Quand compter un sentier comme parcouru
        </legend>
        <div className={styles.niveaux} data-testid="tolerance-niveaux">
          {NIVEAUX_TOLERANCE.map((niveau) => (
            <label key={niveau.id} className={styles.niveau}>
              <input
                type="radio"
                name="tolerance"
                value={niveau.id}
                checked={niveauActuel === niveau.id}
                data-testid={`tolerance-${niveau.id}`}
                onChange={() => {
                  onChange(niveau.metres)
                }}
              />
              <span>
                <span className={styles.niveauNom}>{niveau.libelle}</span>
                <span className={styles.niveauTexte}>
                  {niveau.explication}
                </span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      {/* La valeur en mètres reste consultable pour qui la veut, en second
          rideau — et c'est le seul endroit qui dit la vérité quand une
          sauvegarde ancienne porte une valeur intermédiaire. */}
      <details className={styles.detail}>
        <summary className={`titre-3 ${styles.detailTitre}`} data-testid="tolerance-detail">
          {niveauActuel === null
            ? `Réglage personnalisé : ${String(shown)} m`
            : `La distance exacte : ${String(shown)} m`}
        </summary>
        <p className={styles.hint}>
          Un tronçon est compté « parcouru » si l’une de vos sorties passe à
          moins de cette distance. Un passage isolé, ou une sortie qui reste toujours à
          distance sans jamais serrer le sentier (une route qui le longe, par
          exemple), n’est jamais compté.
        </p>
        <div className={styles.row}>
          <input
            type="range"
            min={TOLERANCE_MIN}
            max={TOLERANCE_MAX}
            step={5}
            value={shown}
            data-testid="tolerance-slider"
            aria-label="Distance exacte, en mètres"
            onChange={(e) => {
              onChange(Number(e.target.value))
            }}
          />
          <output className={styles.value} data-testid="tolerance-value">
            {shown} m
          </output>
        </div>
      </details>

      <fieldset className={styles.fieldset}>
        <legend className={`titre-3 ${styles.legend}`}>Seuil « bouclé »</legend>
        <div className={styles.choices} data-testid="completion-choices">
          {COMPLETION_CHOICES.map((seuil) => (
            <label key={seuil} className={styles.choice}>
              <input
                type="radio"
                name="completion"
                value={seuil}
                checked={completionPct === seuil}
                data-testid={`completion-${seuil}`}
                onChange={() => {
                  void setCompletionPct(seuil)
                }}
              />
              {seuil} %
            </label>
          ))}
        </div>
        <p className={styles.hint}>
          À partir de quelle part parcourue un itinéraire est annoncé comme
          bouclé. Seuls ceux qui ont un nom ou un numéro entrent dans le
          compte et dans vos plus avancés. 95 % par défaut : exiger 100 % vous punirait pour un tronçon
          impraticable, une déviation de balisage ou une géométrie
          OpenStreetMap imparfaite — rien de tout cela ne dépend de vous. 100 %
          si vous voulez le compte exact. Le seuil retenu est affiché partout
          où le mot « bouclé » apparaît.
        </p>
      </fieldset>
    </details>
  )
}
