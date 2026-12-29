import { phraseDesMisDeCote, raisonDeLaMise } from '../core/misDeCote.ts'
import { useAppStore } from '../store/appStore.ts'
import { Avis } from './Avis.tsx'
import styles from './TrackManager.module.css'

/**
 * Ce que l'import a mis de côté et que la personne tranche : ce qui ressemble
 * à une sortie déjà là (#165), et ce qui n'a pas été fait à pied (#910).
 */
export function FichiersDeCote() {
  const fichiers = useAppStore((s) => s.importDoublons)
  const importer = useAppStore((s) => s.importerDoublon)
  const ignorer = useAppStore((s) => s.ignorerDoublon)
  const toutIgnorer = useAppStore((s) => s.ignorerTousDoublons)
  if (fichiers.length === 0) return null
  const autresSports = fichiers.filter((f) => f.autreSport !== undefined).map((f) => f.id)
  return (
    <Avis
      ton="attention"
      mot="À vous de voir."
      className={styles.doublons}
      testId="gpx-doublons"
    >
      {' '}
      {phraseDesMisDeCote(fichiers)}
      <ul>
        {fichiers.map((fichier) => (
          <li key={fichier.id}>
            <span className={styles.doublonNom}>{fichier.filename}</span>
            <span>{raisonDeLaMise(fichier)}</span>
            <span className={styles.doublonActions}>
              <button type="button" onClick={() => void importer(fichier.id)}>
                Importer quand même
              </button>
              <button
                type="button"
                onClick={() => {
                  ignorer(fichier.id)
                }}
              >
                Ignorer
              </button>
            </span>
          </li>
        ))}
      </ul>
      {fichiers.length > 1 && (
        <span className={styles.doublonActions}>
          {autresSports.length > 1 && (
            <button type="button" onClick={() => void importer(...autresSports)}>
              Importer les {autresSports.length} d’un autre sport
            </button>
          )}
          <button type="button" onClick={toutIgnorer}>
            Tout ignorer
          </button>
        </span>
      )}
    </Avis>
  )
}
