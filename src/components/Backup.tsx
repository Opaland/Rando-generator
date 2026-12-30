import { useEffect, useRef, useState } from 'react'
import { useAppStore } from '../store/appStore.ts'
import { estSafari } from '../core/stockage.ts'
import { formatOctets } from '../lib/format.ts'
import { Avis } from './Avis.tsx'
import { LienAide } from './LienAide.tsx'
import { estInterrompue } from '../store/ecrireLaRestauration.ts'
import { ReponseAmenee } from './ReponseAmenee.tsx'
import styles from './Backup.module.css'

/**
 * Sauvegarde complète : l'exporter, la relire ailleurs (issue #132).
 *
 * Tout vit dans le navigateur — les traces et les zones dans IndexedDB, les
 * réglages dans le stockage local depuis #203. Rien ne suit d'un
 * appareil à l'autre, et vider les données du site efface des années de
 * traces. C'est le prix de « vos traces ne quittent jamais votre
 * navigateur » — et un prix doit être annoncé, pas découvert.
 */
export function Backup() {
  const tracks = useAppStore((s) => s.tracks)
  const customItineraries = useAppStore((s) => s.customItineraries)
  const parcoursDeclares = useAppStore((s) => s.parcoursDeclares)
  const objectifs = useAppStore((s) => s.objectifs)
  const exporterSauvegarde = useAppStore((s) => s.exporterSauvegarde)
  const importerSauvegarde = useAppStore((s) => s.importerSauvegarde)
  const backupMessage = useAppStore((s) => s.backupMessage)
  const sauvegardeErreur = useAppStore((s) => s.sauvegardeErreur)
  const clearBackupMessage = useAppStore((s) => s.clearBackupMessage)
  const inputRef = useRef<HTMLInputElement | null>(null)
  const [enCours, setEnCours] = useState(false)
  const stockage = useAppStore((s) => s.stockage)
  const rafraichirStockage = useAppStore((s) => s.rafraichirStockage)

  // Mesuré à l'ouverture de la section, et non au chargement de la page :
  // c'est ici que le chiffre a une raison d'être lu.
  useEffect(() => {
    void rafraichirStockage()
  }, [rafraichirStockage, tracks.length])

  const webkit =
    typeof navigator === 'undefined' ? false : estSafari(navigator.userAgent)

  // Les déclarations comptent : sans elles, quelqu'un qui n'a coché que des
  // itinéraires, sans un seul fichier, ne pouvait pas sauvegarder (#559).
  const aQuelqueChose =
    tracks.length > 0 ||
    customItineraries.length > 0 ||
    parcoursDeclares.length > 0 ||
    objectifs.length > 0

  return (
    <details className={styles.section} data-testid="backup">
      <summary className="acc-summary">
        <h2 id="backup-title" className="titre-2">
          Sauvegarde
        </h2>
      </summary>

      <p className={styles.hint}>
        Vos sorties sont stockées dans ce navigateur, et nulle part ailleurs :
        elles ne suivent pas sur votre téléphone, et vider les données du site
        les efface. Un fichier de sauvegarde est la seule copie qui vous
        appartienne — gardez-le où vous voulez.
      </p>
      <LienAide section="sortant">Ce qui sort de votre appareil</LienAide>

      {stockage && (
        <p className={styles.stockage} data-testid="stockage-etat">
          {stockage.octetsUtilises === null
            ? 'Ce navigateur ne dit pas combien de place vos données occupent.'
            : `${formatOctets(stockage.octetsUtilises)} occupés par vos données.`}{' '}
          {stockage.persistant === true
            ? 'Le navigateur s’est engagé à ne pas les effacer pour faire de la place.'
            : stockage.persistant === false
              ? 'Le navigateur ne s’est pas engagé à les conserver : il peut les effacer pour faire de la place.'
              : 'Ce navigateur ne dit pas s’il s’engage à les conserver.'}
        </p>
      )}

      {webkit && (
        <Avis ton="attention" mot="À savoir." className={styles.avertissement} testId="stockage-webkit">
          {' '}
          Sur iPhone, iPad et Safari, les données d’un site peuvent être
          effacées après sept jours sans visite. Exportez une sauvegarde&nbsp;:
          c’est la seule copie qui ne dépende pas du navigateur.
        </Avis>
      )}

      <div className={styles.actions}>
        <button
          type="button"
          className={`btn-secondary ${styles.action}`}
          data-testid="backup-export"
          disabled={!aQuelqueChose || enCours}
          onClick={() => {
            setEnCours(true)
            void exporterSauvegarde().finally(() => {
              setEnCours(false)
            })
          }}
        >
          Enregistrer une sauvegarde
        </button>
        <button
          type="button"
          className={`btn-secondary ${styles.action}`}
          data-testid="backup-import"
          disabled={enCours}
          onClick={() => inputRef.current?.click()}
        >
          Restaurer une sauvegarde
        </button>
      </div>

      {sauvegardeErreur && (
        <ReponseAmenee
          ton="echec"
          message={sauvegardeErreur}
          defaut="Sauvegarde refusée."
          role="alert"
          testId="sauvegarde-erreur"
        />
      )}

      <input
        ref={inputRef}
        type="file"
        accept=".gz,.json,application/gzip,application/json"
        hidden
        data-testid="backup-input"
        onChange={(event) => {
          const file = event.target.files?.[0]
          event.target.value = ''
          if (!file) return
          setEnCours(true)
          void importerSauvegarde(file).finally(() => {
            setEnCours(false)
          })
        }}
      />

      {!aQuelqueChose && (
        <p className={styles.hint} data-testid="backup-empty">
          Rien à sauvegarder pour l’instant : importez une sortie, déclarez un
          itinéraire parcouru ou suivez-en un comme objectif.
        </p>
      )}

      <p className={styles.hint}>
        Restaurer <strong>ajoute</strong> sans remplacer : une sortie déjà
        présente est reconnue à son tracé et ignorée, même sous un autre nom de
        fichier. Vous pouvez restaurer la même sauvegarde deux fois sans rien
        dupliquer.
      </p>

      <p className={styles.hint} data-testid="backup-reglages">
        Les réglages ne sont jamais repris : ceux de cet appareil restent les
        vôtres.
      </p>

      {backupMessage && (
        <ReponseAmenee
          ton={estInterrompue(backupMessage) ? 'echec' : 'neutre'}
          message={backupMessage}
          defaut="C’est fait."
          role="status"
          testId="backup-message"
          geste={
            <button
              type="button"
              className="btn-icon-close"
              aria-label="Masquer ce message"
              onClick={clearBackupMessage}
            >
              ×
            </button>
          }
        />
      )}
    </details>
  )
}
