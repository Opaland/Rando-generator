import { useAppStore } from '../store/appStore.ts'
import { actionsPossibles } from '../core/recorder.ts'
import {
  chiffresDeLaSortie,
  expliqueLesChiffres,
  profilDeSortie,
} from '../core/sortieEnCours.ts'
import { formatChrono, formatDistance } from '../lib/format.ts'
import { garderLeFocusDeLaSortie } from '../lib/focusSuivant.ts'
import { useHorloge } from '../lib/useHorloge.ts'
import { AlerteDeSortie } from './AlerteDeSortie.tsx'
import { AvisDInterruption } from './AvisDInterruption.tsx'
import { AvisDisquePlein } from './AvisDisquePlein.tsx'
import { ConfirmDeleteButton } from './ConfirmDeleteButton.tsx'
import { EcranTenu } from './EcranTenu.tsx'
import { ElevationChart } from './ElevationChart.tsx'
import { Avis } from './Avis.tsx'
import styles from './Enregistreur.module.css'

/**
 * L'écran de marche (issue #152, pierre 3).
 *
 * C'est ici que la boucle se referme : jusqu'à présent, pour voir sa
 * progression, il fallait enregistrer sa sortie dans une autre application,
 * l'exporter et l'importer. La proposition de valeur dépendait d'un
 * concurrent — ce que l'audit externe du 20/08 appelle le seul problème
 * existentiel du produit.
 *
 * **Enregistrer n'est pas guider.** Aucune instruction, aucune voix, aucun
 * recalcul d'itinéraire : on se souvient d'où l'on est passé, on ne dit à
 * personne où aller.
 *
 * Ce qui n'y figure pas, et pourquoi :
 *
 * - **« ce qu'il reste »**, que la feuille de route mentionne, suppose de
 *   savoir quel itinéraire on suit. Rien ne le dit aujourd'hui, et le
 *   déduire de la position demanderait un appariement en direct dont le
 *   seuil change ce qui est compté (#150, #151) ;
 * - **une vitesse instantanée.** Sur du GPS brut, elle saute de 2 à 15 km/h
 *   d'un relevé à l'autre. La moyenne, elle, veut dire quelque chose.
 */

export function Enregistreur() {
  const enregistrement = useAppStore((s) => s.enregistrement)
  const sortieReprise = useAppStore((s) => s.sortieReprise)
  const demarrerSortie = useAppStore((s) => s.demarrerSortie)
  const suspendreSortie = useAppStore((s) => s.suspendreSortie)
  const poursuivreSortie = useAppStore((s) => s.poursuivreSortie)
  const terminerSortie = useAppStore((s) => s.terminerSortie)
  const abandonnerSortie = useAppStore((s) => s.abandonnerSortie)

  // Les chiffres avancent avec l'horloge, pas avec les positions : entre
  // deux relevés il peut s'écouler dix secondes, et un compteur figé
  // pendant dix secondes ressemble à une application plantée. La minuterie
  // est nommée une fois et partagée avec la poignée de la feuille, qui
  // affiche la même durée (CLAUDE.md §4).
  const enMarche = enregistrement.etat === 'enregistrement'
  const maintenant = useHorloge(enMarche)

  const actions = actionsPossibles(enregistrement)
  const chiffres = chiffresDeLaSortie(enregistrement, maintenant)
  const auRepos = enregistrement.etat === 'repos'
  // Ce que valent les tirets et les zéros. Un chiffre vide qu'on
  // n'explique pas se lit comme une panne (issue #500).
  const pourquoi = expliqueLesChiffres(chiffres)
  // Recalculé à chaque rendu : c'est voulu, le profil s'allonge avec les
  // positions qui arrivent (issue #502). `ElevationChart` suit déjà une
  // fenêtre qui grandit avec `profile.distances` tant que personne n'a
  // zoomé — pas de logique de suivi à écrire ici.
  const profil = profilDeSortie(enregistrement)

  return (
    <section className={styles.section} data-testid="enregistreur" onClickCapture={garderLeFocusDeLaSortie}>
      <h2 className="titre-2">Enregistrer une sortie</h2>

      <AlerteDeSortie />

      <AvisDInterruption />

      {auRepos ? (
        <>
          <button
            type="button"
            className={`btn-primary ${styles.demarrer}`}
            data-testid="sortie-demarrer"
            onClick={() => {
              demarrerSortie()
            }}
          >
            Démarrer
          </button>
          <p className={styles.aide}>
            Sentiers retient par où vous passez, et rien d’autre. La position
            ne quitte pas l’appareil, même pendant l’enregistrement.
          </p>
          {/* Pixel 7 verrouillé : GPS suspendu 25 min sans erreur (sortieEnCours.ts, #560). */}
          <p className={styles.aide} data-testid="sortie-ecran-allume">
            Gardez l’écran allumé pendant la marche : sur certains
            téléphones, un écran verrouillé suspend la localisation sans
            prévenir.
          </p>
        </>
      ) : (
        <>
          {sortieReprise && (
            <Avis
              ton="discret"
              mot="Sortie retrouvée, en pause"
              className={styles.reprise}
              role="status"
              testId="sortie-reprise"
            >
              {' '}
              : l’appli s’était arrêtée. Reprenez si vous marchez toujours.
            </Avis>
          )}

          <dl className={styles.chiffres} data-testid="sortie-chiffres">
            <div className={styles.chiffre}>
              <dt>Distance</dt>
              <dd data-testid="sortie-distance">
                {formatDistance(chiffres.distanceMetres)}
              </dd>
            </div>
            <div className={styles.chiffre}>
              <dt>Durée</dt>
              <dd data-testid="sortie-duree">
                {formatChrono(chiffres.dureeEnMarcheMs)}
              </dd>
            </div>
            <div className={styles.chiffre}>
              <dt>Dénivelé +</dt>
              <dd data-testid="sortie-denivele">
                {chiffres.deniveleMetres === null
                  ? '—'
                  : `${String(Math.round(chiffres.deniveleMetres))} m`}
              </dd>
            </div>
          </dl>
          {/* Sous les trois chiffres, en pleine largeur : dans sa colonne de
              110 px, la phrase prenait sept lignes (#978). */}
          {pourquoi.distance !== null && (
            <p className={styles.aide} data-testid="sortie-distance-pourquoi">
              {pourquoi.distance}
            </p>
          )}
          {pourquoi.denivele !== null && (
            <p className={styles.aide} data-testid="sortie-denivele-pourquoi">
              {pourquoi.denivele}
            </p>
          )}
          {enMarche && <EcranTenu />}
          {chiffres.points === 0 && (
            <p className={styles.aide} data-testid="sortie-attente">
              En attente de la première position…
            </p>
          )}
          <div className={styles.actions}>
            {actions.includes('suspendre') && (
              <button
                type="button"
                className={`btn-secondary ${styles.action}`}
                data-testid="sortie-pause"
                onClick={() => {
                  suspendreSortie()
                }}
              >
                Pause
              </button>
            )}
            {actions.includes('reprendre') && (
              <button
                type="button"
                className={`btn-secondary ${styles.action}`}
                data-testid="sortie-reprendre"
                onClick={() => {
                  poursuivreSortie()
                }}
              >
                Reprendre
              </button>
            )}
            <button
              type="button"
              className={`btn-primary ${styles.action}`}
              data-testid="sortie-terminer"
              onClick={() => {
                void terminerSortie()
              }}
            >
              Terminer
            </button>
            {/*
              Abandonner n'est pas dans l'issue, et on ne peut pas s'en
              passer : démarrer par accident arrive — une poche, un appui de
              trop — et personne ne veut d'une sortie fantôme de trois mètres
              dans son historique. `terminer` produit une trace, celui-ci
              n'en produit aucune, d'où la confirmation — annoncée ici,
              et absente jusqu'au 27/12 (#999).
            */}
            <ConfirmDeleteButton
              label="Abandonner la sortie, sans la garder"
              texte="Abandonner"
              testId="sortie-abandonner"
              focusTenu
              onConfirm={() => {
                void abandonnerSortie()
              }}
            />
          </div>
          {/* Sous les boutons, comme le profil : en gros texte, au-dessus, il
              les poussait sous le pli (#1013). */}
          <AvisDisquePlein />
          {/* Sous les boutons : au-dessus, il les poussait hors de l'écran
              du téléphone, « Reprendre » compris (#1002). */}
          {/*
            Le dénivelé porte déjà l'explication d'une altitude absente
            (`pourquoi.denivele`, issue #500) : afficher un profil ici serait
            soit vide, soit — pire — une ligne plate à zéro. `fillElevationGaps`
            comble un trou entre deux relevés connus, pas l'absence totale de
            donnée, et un aplat à zéro se lirait comme un terrain plat plutôt
            que comme un chiffre qu'on n'a pas.
          */}
          {profil !== null && chiffres.deniveleMetres !== null && (
            <div data-testid="sortie-profil">
              <ElevationChart profile={profil} />
            </div>
          )}
        </>
      )}
    </section>
  )
}
