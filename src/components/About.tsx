import { useEffect, useRef } from 'react'
import type { SectionAPropos } from '../core/sommaireAPropos.ts'
import {
  CONFIRM_FACTOR,
  CONFIRM_RATIO,
  MAX_WALK_SPEED_MPS,
  MIN_RUN_SAMPLES,
} from '../core/matching.ts'
import { DEFAULT_TOLERANCE_METERS, STEP_METERS } from '../core/types.ts'
import { NETWORK_EXPLANATIONS } from '../lib/networkDisplay.ts'
import { parTestId } from '../lib/focusSuivant.ts'
import { useAPropos } from '../store/aPropos.ts'
import { SectionDAPropos } from './SectionDAPropos.tsx'
import styles from './About.module.css'
import { SortiesReseau } from './SortiesReseau.tsx'
import { CeQuiSort } from './CeQuiSort.tsx'
import { SommaireAPropos } from './SommaireAPropos.tsx'
import { DonneesEtLicences } from './DonneesEtLicences.tsx'

/**
 * Amène une section sous l'en-tête collant, et y pose le focus.
 *
 * Le dialogue seul défile : `scrollIntoView` ferait défiler aussi la page
 * derrière lui (#741).
 */
function amener(dialog: HTMLDialogElement, section: SectionAPropos) {
  const titre = dialog.querySelector<HTMLElement>(`[data-a-propos="${section}"]`)
  const entete = dialog.querySelector('header')
  if (!titre || !entete) return
  dialog.scrollTop +=
    titre.getBoundingClientRect().top - entete.getBoundingClientRect().bottom - MARGE_DU_TITRE
  titre.focus({ preventScroll: true })
}

/** Entre l'en-tête et le titre amené, en pixels : le liseré de focus y tient. */
const MARGE_DU_TITRE = 8

/** Le seuil du calcul, tel qu'il se lit : « 28,5 ». */
const VITESSE_MAX = (MAX_WALK_SPEED_MPS * 3.6).toLocaleString('fr-FR', {
  maximumFractionDigits: 1,
})

/** Page À propos : licences, marques, engagement privacy. */
export function About() {
  const open = useAPropos((s) => s.ouvert)
  const section = useAPropos((s) => s.section)
  const onClose = useAPropos((s) => s.fermer)
  const demanderLeGuide = useAPropos((s) => s.demanderLeGuide)
  const dialogRef = useRef<HTMLDialogElement | null>(null)

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    if (open && !dialog.open) dialog.showModal()
    if (!open && dialog.open) {
      dialog.close()
      // Le dialogue vient de rendre le focus à son bouton : le guide, demandé
      // d'ici (#767), le prend après lui.
      if (useAPropos.getState().guideDemande) parTestId('onboarding-fermer')()?.focus()
    }
    if (!open) return
    if (section) amener(dialog, section)
    else dialog.scrollTop = 0
  }, [open, section])

  return (
    <dialog
      ref={dialogRef}
      className={styles.dialog}
      aria-labelledby="about-title"
      data-testid="about-dialog"
      onClose={onClose}
      onClick={(event) => {
        // Clic sur le fond (backdrop) : fermer.
        if (event.target === dialogRef.current) onClose()
      }}
    >
      <div className={styles.content}>
        <header className={styles.header}>
          <span className="balise" aria-hidden="true">
            <span />
            <span />
          </span>
          <h2 className="titre-1" id="about-title">À propos de Sentiers</h2>
          <button
            type="button"
            className="btn-icon-close"
            aria-label="Fermer"
            onClick={onClose}
          >
            ×
          </button>
        </header>

        <SommaireAPropos
          onAller={(cle) => {
            if (dialogRef.current) amener(dialogRef.current, cle)
          }}
        />

        <div className={styles.aide}>
          <button
            type="button"
            className="btn-secondary"
            data-testid="about-guide"
            onClick={demanderLeGuide}
          >
            Guide de démarrage
          </button>
          <a href="pourquoi.html" data-testid="about-pourquoi">
            Pourquoi Sentiers&nbsp;?
          </a>
        </div>

        <SectionDAPropos cle="local" testId="about-local">
          <p>
            Vos sorties — fichiers GPX, FIT, TCX — sont lues et analysées{' '}
            <strong>uniquement dans votre navigateur</strong>, et stockées
            localement — les sorties et les points d’intérêt emportés dans
            IndexedDB, les cartes emportées dans le cache du navigateur, vos
            réglages dans le stockage local. Le calcul de complétion se fait chez vous,
            de bout en bout. Aucune de vos sorties ne quitte votre appareil, ni
            aucun identifiant ni mesure d’audience&nbsp;; la forme d’un itinéraire
            que vous importez ou tracez, si. Ni compte, ni serveur applicatif.
          </p>
          <p>
            C’est vrai aussi — et surtout — d’une{' '}
            <strong>sortie que vous enregistrez</strong>. Pendant
            l’enregistrement, votre position est relevée toutes les quelques
            secondes et écrite dans le stockage de votre navigateur, pour qu’une
            sortie survive à un onglet fermé. Gardez l’écran allumé&nbsp;: sur
            certains téléphones, dont Android, un écran verrouillé suspend la
            localisation, et le chemin fait pendant ce temps n’est pas compté.
            Sentiers demande au navigateur de ne pas l’éteindre et vous dit s’il
            l’a obtenu.
            <strong> Elle n’est envoyée à personne</strong>, ni pendant, ni
            après. Aucun serveur n’est contacté pour enregistrer, et il n’y a
            rien à désactiver pour que ce soit vrai&nbsp;: il n’existe pas de
            code qui le ferait.
          </p>
          <p>
            C’est vrai de vos sorties, de vos réglages, de vos objectifs et de
            votre historique. Ce n’est pas vrai de tout&nbsp;: afficher une
            carte, c’est demander des images à quelqu’un. Le détail est juste
            en&nbsp;dessous, et il vaut mieux le lire que le deviner.
          </p>
          <p>
            Ce choix a un prix, et il est juste de l’annoncer :{' '}
            <strong>vos données ne suivent pas d’un appareil à l’autre</strong>,
            et vider les données du site les efface définitivement. La section
            «&nbsp;Sauvegarde&nbsp;» écrit un fichier que vous gardez où vous
            voulez, et qui se relit ici ou sur un autre appareil.
          </p>
        </SectionDAPropos>

        <SortiesReseau ouvert={open} />

        <CeQuiSort />

        <DonneesEtLicences />

        <SectionDAPropos cle="reseaux">
          <p>
            Ce sont les trois familles d’itinéraires balisés par la FFRandonnée
            et ses comités, reconnaissables à leurs marques peintes sur les
            arbres, les rochers et les poteaux&nbsp;:
          </p>
          <ul>
            <li>
              <strong>GR</strong> — {NETWORK_EXPLANATIONS.GR} Le GR 7
              traverse la France des Vosges aux Pyrénées.
            </li>
            <li>
              <strong>GRP</strong> — {NETWORK_EXPLANATIONS.GRP}
            </li>
            <li>
              <strong>PR</strong> — {NETWORK_EXPLANATIONS.PR} C’est la balade
              du dimanche.
            </li>
          </ul>
          <p>
            S’y ajoutent les <strong>itinéraires internationaux</strong> —
            Compostelle, Via Alpina, sentiers européens — qu’OpenStreetMap
            déclare à part, sous le sigle «&nbsp;INTER&nbsp;»&nbsp;: ils
            traversent plusieurs pays, et leur balisage change avec eux, donc Sentiers n’en promet aucun. Puis les{' '}
            <strong>boucles locales</strong> publiées en données ouvertes par
            des collectivités, et vos <strong>itinéraires personnels</strong> —
            importés ou tracés ici.
          </p>
          <p>
            Le{' '}
            <strong>
              balisage affiché vient du tag <code>osmc:symbol</code>
            </strong>
            , qui décrit la marque réellement peinte sur l’arbre — et non d’une
            référence commençant par «&nbsp;GR&nbsp;». Ce tag est{' '}
            <strong>très inégal selon les massifs</strong>&nbsp;: quand il
            manque, la ligne
            «&nbsp;Balisé&nbsp;» n’apparaît pas, plutôt que d’annoncer une
            marque approximative à quelqu’un qui la cherchera sur un poteau.
          </p>
          <p>
            De même, le <strong>sol</strong> et l’<strong>eau</strong> se
            filtrent par ce qu’OpenStreetMap dit, jamais par un jugement&nbsp;:
            «&nbsp;entièrement dur ou stabilisé&nbsp;» et non
            «&nbsp;accessible&nbsp;», un <strong>détour en mètres</strong> et
            non «&nbsp;avec de l’eau&nbsp;». Un point d’eau absent de la carte
            ne veut pas dire qu’il n’y en a pas&nbsp;: il veut dire que personne
            ne l’a saisi.
          </p>
          <p>
            Enfin, une partie des itinéraires d’OpenStreetMap{' '}
            <strong>ne déclare aucun réseau</strong>. Sentiers les affiche à
            part, sous le nom «&nbsp;réseau non déclaré&nbsp;» et le sigle
            «&nbsp;?&nbsp;», plutôt que de les ranger d’office parmi
            les PR&nbsp;: ce peut être un circuit balisé que personne n’a qualifié, comme un tracé qui n’a jamais
            porté la moindre marque sur un arbre. La différence se voit sur le
            terrain, et l’application n’est pas en mesure de la trancher à votre
            place.
          </p>
        </SectionDAPropos>

        <SectionDAPropos cle="marques">
          <p>
            GR®, GR de Pays® et PR® sont des marques de la FFRandonnée. Cette
            application est indépendante et fondée sur les données
            OpenStreetMap.
          </p>
        </SectionDAPropos>

        <SectionDAPropos cle="prudence">
          <p>
            Les tracés affichés sont issus de contributions bénévoles et peuvent
            être incomplets ou datés. Sentiers est un outil de suivi, pas un
            outil de navigation : sur le terrain, emportez une carte à jour ou
            un topoguide, et adaptez vos sorties à la météo et à votre niveau.
          </p>
          <p>
            <strong>Un tronçon barré est marqué fermé dans OpenStreetMap</strong>&nbsp;:
            en travaux, interdit à pied ou d’accès interdit. Nous n’avons pas
            d’autre source, et elle ignore beaucoup de fermetures&nbsp;: arrêtés,
            chantiers forestiers, éboulements récents. L’absence d’avertissement ne
            veut donc pas dire que le passage est libre. La date affichée est
            celle de la dernière modification du chemin, ou de sa dernière
            vérification, jamais celle de la fermeture. Avant de partir,
            regardez le site de la commune ou du comité de randonnée.
          </p>
        </SectionDAPropos>

        <SectionDAPropos cle="calcul">
          <p>
            Chaque itinéraire est échantillonné tous les {STEP_METERS} mètres ; un point
            est « parcouru » si l’une de vos sorties passe à moins de la
            tolérance choisie ({DEFAULT_TOLERANCE_METERS} m par défaut). Chaque point vaut sa part de la
            longueur du chemin&nbsp;: la progression est le rapport des
            kilomètres parcourus sur l’ensemble.
          </p>
          <p>
            Trois règles évitent de compter ce qui n’a pas été marché&nbsp;: un
            passage ne compte qu’à partir de {MIN_RUN_SAMPLES} points consécutifs,
            environ {MIN_RUN_SAMPLES * STEP_METERS}&nbsp;m — couper un sentier n’est
            pas le parcourir&nbsp;; au moins {CONFIRM_RATIO * 100}&nbsp;% de ces
            points doivent être frôlés, à moins de {CONFIRM_FACTOR * 100}&nbsp;% de la
            tolérance — longer un sentier à distance ne suffit pas&nbsp;; et ce
            qui est parcouru à plus de {VITESSE_MAX}&nbsp;km/h, en voiture par exemple,
            ne compte pas.
          </p>
        </SectionDAPropos>
      </div>
    </dialog>
  )
}
