import {
  lazy,
  Suspense,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { parSelecteur, parTestId, rendreLeFocusA } from './lib/focusSuivant.ts'
import { useRetourFermeLaFiche } from './lib/retourFermeLaFiche.ts'
import { About } from './components/About.tsx'
import { Version } from './components/Version.tsx'
import { AnnonceDeZone } from './components/AnnonceDeZone.tsx'
import { Avis } from './components/Avis.tsx'
import { AvisDuMessage } from './components/AvisDuMessage.tsx'
import { Backup } from './components/Backup.tsx'
import { CustomItineraries } from './components/CustomItineraries.tsx'
import { Dashboard } from './components/Dashboard.tsx'
import { DemarrerRapide } from './components/DemarrerRapide.tsx'
import { EmptyState } from './components/EmptyState.tsx'
import { ProgressionSansZone } from './components/ProgressionSansZone.tsx'
import { Enregistreur } from './components/Enregistreur.tsx'
import { temoinDeSortie } from './core/sortieEnCours.ts'
import { PoigneeTexte } from './components/PoigneeTexte.tsx'
import { History } from './components/History.tsx'
import { ItineraryCard } from './components/ItineraryCard.tsx'
import { ItineraryDetail } from './components/ItineraryDetail.tsx'
import { ItineraryList } from './components/ItineraryList.tsx'
import { LocateButton } from './components/LocateButton.tsx'
import { SignalPerduSurLaCarte } from './components/SignalPerduSurLaCarte.tsx'
import { DiscoveryFiltersPanel } from './components/DiscoveryFiltersPanel.tsx'
import { Objectifs } from './components/Objectifs.tsx'
import { OfflineBanner } from './components/OfflineBanner.tsx'
import { UpdateBanner } from './components/UpdateBanner.tsx'
import { RouteDrawer } from './components/RouteDrawer.tsx'
import { ReglageClaude } from './components/ReglageClaude.tsx'
import { Settings } from './components/Settings.tsx'
import { TrackManager } from './components/TrackManager.tsx'
import { DemoBanner } from './components/DemoBanner.tsx'
import { InstallButton } from './components/InstallButton.tsx'
import { ModeSwitch } from './components/ModeSwitch.tsx'
import {
  guideDemarrageVisible,
  guideDisponible,
  rappelGuideVisible,
  sectionsVisibles,
} from './core/affichage.ts'
import { BarreOnglets } from './components/BarreOnglets.tsx'
import { useHauteurMesuree } from './components/useHauteurMesuree.ts'
import {
  ANCRE_AFFICHAGE,
  ancreDeLOnglet,
  ancreDeSection,
  contenuHorsDAtteinte,
  dispositionDemandee,
  positionInitiale,
  positionPeinte,
  positionPourOnglet,
  sectionsDeLOnglet,
  type Onglet,
  type PositionFeuille,
  type SectionApp,
} from './core/maquetteOnglets.ts'
import { ZonePicker } from './components/ZonePicker.tsx'
import { REQUETE_COMPACTE, useEcranBas, useEcranCompact } from './lib/ecran.ts'
import { pourcentageMesurable } from './core/milestones.ts'
import { useAppStore } from './store/appStore.ts'
import { useAPropos } from './store/aPropos.ts'
import { useCleClaude } from './store/cleClaude.ts'
import { useReseauxVisibles } from './store/reseauxVisibles.ts'
import styles from './App.module.css'
import {
  attributionTexte,
  creditsImprimes,
  IGN,
  MARQUES_FFRANDONNEE,
  OSM,
} from './lib/attribution.ts'

// La carte (MapLibre, ~900 kB) est chargée à part : le tableau de bord et les
// listes sont utilisables immédiatement.
const MapView = lazy(() => import('./components/MapView.tsx'))

/*
 * Les positions de la feuille du panneau sur téléphone (voir .sidebar dans
 * App.module.css) sont définies dans core/maquetteOnglets : une règle les
 * consulte pour décider où poser la feuille en changeant d'onglet, et cette
 * règle s'éprouve sans DOM. Sur grand écran la feuille n'existe pas : le
 * panneau est une colonne, et cet état n'a aucun effet.
 */

const SUIVANTE: Record<PositionFeuille, PositionFeuille> = {
  repliee: 'moitie',
  moitie: 'pleine',
  pleine: 'repliee',
}

const ACTION: Record<PositionFeuille, string> = {
  repliee: 'ouvrir le panneau',
  moitie: 'agrandir le panneau',
  pleine: 'réduire le panneau',
}

/**
 * Le conteneur qui porte le repère d'une section.
 *
 * Un `div` neutre plutôt qu'un attribut posé dans chacun des onze
 * composants : le repère vient de `core/maquetteOnglets`, et il n'a à être
 * lu qu'à un seul endroit. Onze littéraux recopiés auraient été la
 * quatrième garde oubliée de CLAUDE.md §4 — celle qu'on découvre en
 * cherchant pourquoi un onglet ne mène nulle part.
 *
 * Le panneau est une grille : un enveloppement par section garde une case
 * par section, donc les mêmes gouttières qu'avant.
 */
function Ancre({
  section,
  children,
}: {
  section: SectionApp
  children: ReactNode
}) {
  return <div data-ancre={ancreDeSection(section)}>{children}</div>
}

function App() {
  const init = useAppStore((s) => s.init)
  const dbWarning = useAppStore((s) => s.dbWarning)
  const hasZoneData = useAppStore((s) => s.itineraries.length > 0)
  const hasCustomData = useAppStore((s) => s.customItineraries.length > 0)
  const hasTracks = useAppStore((s) => s.tracks.length > 0)
  const zoneLoading = useAppStore((s) => s.zoneLoading)
  // Des objectifs se montrent sans zone (#764) : l'onglet n'est pas vide —
  // sauf en mode simple, qui cache leur section (revue du 17/12).
  const aucunObjectif = useAppStore((s) => s.objectifs.length === 0)
  // Une zone en erreur ne pose pas `zoneKey` : seul `setItineraries` le fait.
  const zoneEnErreur = useAppStore((s) => s.zoneError !== null)
  /**
   * Le pourcentage global, ou `null` quand il n'y a rien à mesurer.
   *
   * `pct` vaut 0 dès que le calcul tourne, même sur un ensemble vide : la
   * poignée accueillait donc les nouveaux venus par « 0 % parcourus » alors
   * qu'aucune zone n'était chargée (AUDIT_UX.md, constat U5). Ce n'est pas
   * décourageant, c'est faux — il n'y a pas 0 % de parcouru, il n'y a rien
   * à parcourir. `pourcentageMesurable` porte la question une seule fois.
   */
  const globalPct = useAppStore((s) =>
    pourcentageMesurable(s.matching?.global)
      ? (s.matching?.global.pct ?? null)
      : null,
  )
  const zoneRestoredAtStartup = useAppStore((s) => s.zoneRestoredAtStartup)
  const modeAffichage = useAppStore((s) => s.modeAffichage)
  const grosTexte = useAppStore((s) => s.grosTexte)
  const guideFerme = useAppStore((s) => s.guideFerme)
  const setGuideFerme = useAppStore((s) => s.setGuideFerme)
  // Une sortie retrouvée en pause se montre même panneau replié ; le réglage
  // de la personne reste, et reprend dès qu'elle a repris ou fini (#1002).
  const panneauReplie = useAppStore((s) => s.panneauReplie && !s.sortieReprise)
  const setPanneauReplie = useAppStore((s) => s.setPanneauReplie)
  const sortieReprise = useAppStore((s) => s.sortieReprise)
  const sections = sectionsVisibles(modeAffichage)
  const enregistrement = useAppStore((s) => s.enregistrement)
  const donnees = {
    itineraires: hasZoneData,
    itinerairesPerso: hasCustomData,
    // Une sortie en cours en est une : le guide couvrait celle qu'on retrouve
    // en pause après une fermeture (#1002).
    traces: hasTracks || enregistrement.etat !== 'repos',
    chargement: zoneLoading,
  }

  // Navigation par onglets (issue #171), disposition par défaut depuis que
  // la porte de #177 a été levée. Les accordéons restent servis par
  // `?maquette=accordeons` — ce qui laisse la session E2 conduisible et un
  // retour en arrière possible. Lu une seule fois : la disposition ne change
  // pas en cours de session.
  const [maquette] = useState(
    () =>
      typeof window !== 'undefined' &&
      dispositionDemandee(window.location.search) === 'onglets',
  )
  const [ongletActif, setOngletActif] = useState<Onglet>('carte')
  /**
   * Section à rejoindre au prochain rendu, ou `null` quand il n'y a rien à
   * rejoindre. Une référence et non un état : la vider est un ménage, pas un
   * fait dont un rendu dépend, et l'y mettre déclencherait le rendu en
   * cascade que le lint interdit à juste titre.
   */
  const ancreVisee = useRef<string | null>(null)
  /**
   * Le compteur, lui, est un état : c'est lui qui dit « on vient de demander
   * ». Sans lui, l'effet devrait dépendre de l'onglet actif, et il se
   * relancerait au dépliage du panneau — quelqu'un qui replie puis rend sa
   * colonne perdrait sa place dans la liste sans avoir rien demandé.
   */
  const [demandeDAncre, setDemandeDAncre] = useState(0)
  const panneauRef = useRef<HTMLElement>(null)
  const contenuRef = useRef<HTMLDivElement>(null)
  const poigneeRef = useRef<HTMLButtonElement>(null)
  useHauteurMesuree(poigneeRef, 'poignee')
  const detailOuvert = useAppStore((s) => s.detailItineraryId)
  const fermerLaFiche = useAppStore((s) => s.closeItineraryDetail)
  // Retour ferme la fiche au lieu de quitter l'application (#568).
  useRetourFermeLaFiche(detailOuvert, fermerLaFiche)
  const itineraires = useAppStore((s) => s.itineraries)
  const zoneKey = useAppStore((s) => s.zoneKey)
  const adapterALaZone = useReseauxVisibles((s) => s.adapterALaZone)
  // Chaque zone repart de son propre défaut : l'unique GR y est montré (#594).
  // `setItineraries` l'a déjà posé ; ici, c'est ce qui s'ajoute après coup
  // (boucles locales, démonstration).
  useEffect(() => {
    if (zoneKey !== null) adapterALaZone(zoneKey, itineraires)
  }, [zoneKey, itineraires, adapterALaZone])
  const itinerairesPerso = useAppStore((s) => s.customItineraries)
  const traceOuvert = useAppStore((s) => s.drawMode)
  const compact = useEcranCompact()
  // La barre existe à toutes les largeurs depuis le 23/08 : sur PC aussi, la
  // navigation principale doit être visible sans qu'on la cherche.
  //
  // Ce qu'elle *fait*, en revanche, dépend de la place. Sur téléphone elle
  // filtre les sections, comme depuis #171. Sur grand écran, filtrer a été
  // essayé et rendu : le panneau colonne a la place de tout montrer, et
  // n'en montrer qu'un quart cachait les trois autres derrière un onglet
  // sans rien gagner — une soixantaine de tests de bout en bout perdaient
  // l'accès aux panneaux, ce qui est la même chose vue d'en face. L'onglet
  // y devient donc un repère : il amène à sa première section.
  //
  // Deux booléens plutôt qu'un, parce que ce sont deux questions : « la
  // barre est-elle là » et « filtre-t-elle ». Les confondre est exactement
  // ce qui avait masqué la barre à 800 px pile (AUDIT_UX.md, constat U2).
  const onglets = maquette
  const filtrage = maquette && compact
  // Le repli du panneau ne concerne que la colonne. En dessous du point de
  // rupture c'est une feuille glissante, qui a déjà ses trois positions :
  // deux mécanismes concurrents sur la même surface se contrediraient.
  const panneauLarge = !compact
  // En accordéons, `visible` dit oui à tout : l'empilement d'origine est
  // rendu exactement comme avant, sans une condition de plus à son sujet.
  const visible = (section: SectionApp): boolean =>
    !filtrage || sectionsDeLOnglet(ongletActif).includes(section)

  // Les deux modes se posent sur la racine du document plutôt que sur un
  // conteneur : le gros texte doit atteindre les dialogues et les surcouches
  // de carte, qui sortent de l'arbre du panneau (issue #173).
  // Posé sur la racine plutôt que passé en classe : la barre d'onglets est
  // en position fixe, et c'est la feuille — ailleurs dans l'arbre — qui doit
  // lui réserver sa hauteur (prototype #171).
  useEffect(() => {
    if (onglets) document.documentElement.dataset['maquette'] = 'onglets'
    else delete document.documentElement.dataset['maquette']
  }, [onglets])

  useEffect(() => {
    const racine = document.documentElement
    racine.dataset['mode'] = modeAffichage
    racine.dataset['grosTexte'] = grosTexte ? 'oui' : 'non'
  }, [modeAffichage, grosTexte])

  /*
    Une fiche ouverte occupe un coin de la carte, et les commandes ancrées à
    ce coin doivent s'écarter. Posé sur la racine plutôt que passé en
    propriété : `LocateButton` est ailleurs dans l'arbre, et c'est déjà là
    que vivent `data-mode` et `data-maquette`.

    Une seule source — l'identifiant de la fiche ouverte — plutôt qu'une
    condition recopiée dans chaque commande qui doit bouger (CLAUDE.md §4).
  */
  useEffect(() => {
    const racine = document.documentElement
    if (detailOuvert !== null) racine.dataset['fiche'] = 'ouverte'
    else delete racine.dataset['fiche']
  }, [detailOuvert])
  // Le panneau de tracé occupe le même coin que la fiche (#544).
  useEffect(() => {
    const racine = document.documentElement
    if (traceOuvert) racine.dataset['trace'] = 'ouvert'
    else delete racine.dataset['trace']
  }, [traceOuvert])
  const ouvrirAPropos = useAPropos((s) => s.ouvrir)
  const guideDemande = useAPropos((s) => s.guideDemande)
  /**
   * null = personne n'a touché la poignée, la position se déduit de l'état
   * (voir `positionInitiale`, qui porte les raisons). Dès qu'on la touche,
   * c'est ce choix-là qui vaut.
   */
  const [feuille, setFeuille] = useState<PositionFeuille | null>(null)
  const ecranBas = useEcranBas() && compact
  const positionVoulue =
    feuille ??
    positionInitiale({
      guideAffiche: guideDemarrageVisible(donnees, guideFerme, guideDemande),
      zoneRestauree: zoneRestoredAtStartup,
    })
  const position = positionPeinte(positionVoulue, ecranBas)

  /*
    Écran bas, feuille ouverte : la page devient plus haute que la fenêtre, de
    l'en-tête exactement (App.module.css), et défile jusqu'à la feuille. On
    remonte pour retrouver « À propos ». Seulement après un geste : au
    démarrage, l'en-tête dit où l'on est (#1109).
  */
  const layoutRef = useRef<HTMLDivElement>(null)
  const feuilleTouchee = feuille !== null
  useEffect(() => {
    if (ecranBas && feuilleTouchee && position === 'pleine') {
      layoutRef.current?.scrollIntoView({ block: 'start' })
    }
  }, [ecranBas, feuilleTouchee, position, ongletActif])

  /**
   * Ce qui est replié n'est pas atteignable au clavier.
   *
   * Mesuré : feuille repliée à 52 px, la tabulation traversait vingt-six
   * éléments qu'aucun pixel ne montrait. `overflow: hidden` cache sans
   * retirer, et le parcours de tabulation ne regarde même pas cela.
   *
   * `inert` est posé par le DOM plutôt que par un attribut JSX : React 18 ne
   * connaît pas `inert` comme propriété booléenne et le rendrait en chaîne,
   * où `inert="false"` vaut *inerte* — l'exact contraire de ce qu'on écrit.
   *
   * Sur un navigateur qui ignore `inert` — antérieur à Chrome 102, Safari
   * 15.5 ou Firefox 112 —, l'affectation ne fait rien et la tabulation
   * redescend dans la feuille repliée. C'est une dégradation, pas une panne,
   * et elle vaut d'être dite : l'application demande déjà WebGL 2 pour sa
   * carte, si bien qu'aucun navigateur capable de l'afficher n'est dans ce
   * cas. Si cela cessait d'être vrai, la parade serait `visibility: hidden`
   * sur le contenu replié, qui retire aussi du parcours.
   *
   * La règle qui décide vient du cœur, où elle s'éprouve, et sert aussi à
   * dire ce qui est peint : c'est la même condition, elle n'est pas recopiée.
   */
  useEffect(() => {
    const contenu = contenuRef.current
    if (contenu) contenu.inert = contenuHorsDAtteinte(position, compact)
  }, [position, compact])

  const viserLAncre = (ancre: string) => {
    ancreVisee.current = ancre
    setDemandeDAncre((n) => n + 1)
  }

  /**
   * Changer d'onglet, c'est demander à voir ce qu'il contient.
   *
   * Trois onglets sur quatre n'ont rien à montrer hors de la feuille : y
   * arriver feuille fermée donnait un écran identique à celui qu'on quittait,
   * l'onglet allumé et rien d'autre (AUDIT_UX.md, constat U3). La règle qui
   * décide de la position vit dans core/maquetteOnglets, où elle s'éprouve.
   *
   * Le défilement repart du haut : la feuille est un cadre commun aux quatre
   * onglets, et sa position de défilement lui appartient, pas au contenu.
   * Sans cela, on arrivait au milieu de la liste des itinéraires parce qu'on
   * avait fait défiler celle des traces.
   */
  const changerDOnglet = (onglet: Onglet, section?: SectionApp) => {
    setOngletActif(onglet)
    const ancre = section ? ancreDeSection(section) : ancreDeLOnglet(onglet)
    if (filtrage) {
      setFeuille(positionPourOnglet(onglet, positionVoulue, hasZoneData))
      panneauRef.current?.scrollTo({ top: 0 })
      if (section) viserLAncre(ancre)
      return
    }
    // Sur grand écran rien n'est caché : il n'y a rien à ouvrir, il y a un
    // endroit où aller. Le panneau replié se rend d'abord, sinon on ferait
    // défiler une colonne absente — et l'effet ci-dessous attend ce rendu
    // plutôt que de parier sur une image.
    if (panneauReplie) void setPanneauReplie(false)
    viserLAncre(ancre)
  }

  // « Ajouter mes sorties » mène à l'import, pas en tête de l'onglet : au
  // téléphone, « Enregistrer une sortie » le poussait hors de l'écran (#914).
  // Le bouton part avec son écran : le focus va à l'import, ou au titre de la
  // section si elle est repliée.
  const allerImporter = () => {
    rendreLeFocusA(
      parTestId('gpx-browse'),
      parSelecteur(`[data-ancre="${ancreDeSection('traces')}"] summary`),
    )
    changerDOnglet('sorties', 'traces')
  }

  // Rouvert depuis « À propos » (#767), le guide est peint sur la carte : au
  // téléphone, la feuille s'efface. Une zone choisie le referme, sinon il
  // couvrirait ce qu'il vient de faire charger.
  useEffect(
    () =>
      useAPropos.subscribe((etat, precedent) => {
        if (etat.guideDemande && !precedent.guideDemande) setFeuille('repliee')
      }),
    [],
  )
  useEffect(() => {
    if (zoneLoading) useAPropos.getState().oublierLeGuide()
  }, [zoneLoading])

  // « Réglages, section Claude » : un renvoi posé dans une fiche de sortie,
  // loin d'ici, et qui doit pourtant changer d'onglet (#762).
  const allerAClaude = useRef(changerDOnglet)
  useEffect(() => {
    allerAClaude.current = changerDOnglet
  })
  useEffect(
    () =>
      useCleClaude.subscribe((etat, precedent) => {
        if (etat.reglageVise && !precedent.reglageVise) {
          allerAClaude.current('reglages', 'claude')
        }
      }),
    [],
  )

  /**
   * Amener à la section visée, une fois qu'elle est là.
   *
   * Le défilement ne peut pas se faire dans le gestionnaire de clic : quand
   * le panneau était replié, il n'est pas encore dans le document au moment
   * où l'on clique. Attendre une image (`requestAnimationFrame`) aurait
   * marché la plupart du temps — c'est-à-dire aurait échoué sous charge, et
   * seulement en suite complète (CLAUDE.md §6ter). L'effet, lui, se déclenche
   * *parce que* le panneau vient d'être rendu.
   */
  useEffect(() => {
    const ancre = ancreVisee.current
    if (ancre === null) return
    if (panneauLarge && panneauReplie) return
    // Le panneau seul défile. `scrollIntoView` faisait défiler aussi la
    // page, dès qu'une sortie dépliée la rendait plus haute que l'écran :
    // l'en-tête sortait de l'écran au PC (audit du 02/12, U5, #741). La
    // marge haute (`scroll-padding-top`) reste celle que le CSS lui donne.
    const panneau = panneauRef.current
    const cible = panneau?.querySelector(`[data-ancre="${ancre}"]`)
    if (panneau && cible) {
      const marge = Number.parseFloat(getComputedStyle(panneau).scrollPaddingTop) || 0
      panneau.scrollTo({
        top:
          panneau.scrollTop +
          cible.getBoundingClientRect().top -
          panneau.getBoundingClientRect().top -
          marge,
      })
    }
    ancreVisee.current = null
  }, [demandeDAncre, panneauLarge, panneauReplie])

  /**
   * La feuille se replie sur ce qu'on vient d'y activer : au clavier, le
   * focus partait avec elle. Il suit le geste, vers ce qu'il a ouvert. Au
   * téléphone seulement — au bureau rien ne se replie, et le focus reste
   * dans la liste.
   */
  const suivreAuDehors = (cible: () => HTMLElement | null) => {
    if (!window.matchMedia(REQUETE_COMPACTE).matches) return
    if (!contenuRef.current?.contains(document.activeElement)) return
    rendreLeFocusA(cible, parTestId('sheet-handle'))
  }

  // Choisir un itinéraire dans la liste, c'est demander à le voir sur la
  // carte. La feuille se replie donc : sinon la fiche résumé qui s'ouvre en
  // surimpression se retrouve dessous, hors d'atteinte. On s'abonne au store
  // plutôt que de dériver d'un rendu : c'est le geste qui compte, pas l'état.
  useEffect(
    () =>
      useAppStore.subscribe((etat, precedent) => {
        if (
          etat.selectedItineraryId !== null &&
          etat.selectedItineraryId !== precedent.selectedItineraryId
        ) {
          suivreAuDehors(parTestId('itinerary-card-detail-link'))
          setFeuille('repliee')
        }
        // Retoucher sur la carte le tracé déjà choisi rouvre sa fiche, dont
        // l'identifiant ne change pas : c'est la lecture du profil, relancée à
        // chaque ouverture, qui le dit. Feuille ouverte, elle resterait cachée.
        if (etat.detailItineraryId !== null && etat.elevationLoading && !precedent.elevationLoading) {
          setFeuille('repliee')
        }
        // Même geste pour le tracé (#546) : on trace sur la carte, la
        // feuille à mi-course recouvrait le panneau de tracé tout entier.
        if (etat.drawMode && !precedent.drawMode) {
          suivreAuDehors(parSelecteur('.maplibregl-canvas'))
          setFeuille('repliee')
        }
        // L'application s'est arrêtée en pleine marche et la sortie attend,
        // en pause. Dite sous « Sorties » seulement, on rangeait le
        // téléphone en croyant qu'elle enregistrait (#1002).
        if (etat.sortieReprise && !precedent.sortieReprise) {
          setOngletActif('sorties')
          setFeuille('moitie')
          ancreVisee.current = ancreDeLOnglet('sorties')
          setDemandeDAncre((n) => n + 1)
        }
      }),
    [],
  )

  useEffect(() => {
    void init()
  }, [init])

  // L'alerte de l'enregistreur est-elle devant les yeux ? Au bureau elle s'amène
  // d'elle-même ; au téléphone il faut l'onglet « Sorties », et déplié (#954).
  const panneauOuvert = panneauLarge ? !panneauReplie : position !== 'repliee'
  const alerteDeSortieEnVue = panneauOuvert && (!filtrage || ongletActif === 'sorties')

  const barreOnglets = onglets && (
    <BarreOnglets
      actif={ongletActif}
      onChange={changerDOnglet}
      sortie={temoinDeSortie(enregistrement)}
    />
  )

  return (
    /*
      Nommé pour la feuille de style d'impression (issue #386) : elle a
      besoin de rendre cette colonne haute comme son contenu, et le §385
      vient de coûter une journée à un sélecteur structurel qui ne
      désignait rien.
    */
    <div className={styles.app} data-testid="app" data-ecran={ecranBas ? 'bas' : undefined}>
      {/*
        `data-testid` plutôt qu'un sélecteur de structure (issue #385).

        La feuille d'impression le masquait par `body > header` — qui ne
        désigne **rien** : React monte dans `#root`, cet en-tête n'est donc
        pas un enfant direct de `body`. La règle ne s'appliquait pas, et le
        bandeau de confidentialité sortait sur la fiche de route.

        Un sélecteur qui dépend de l'endroit où React monte est fragile par
        construction ; les six autres lignes du même bloc CSS visent déjà un
        testid.
      */}
      <header className={styles.header} data-testid="en-tete">
        <div className={styles.brand}>
          <span className="balise" aria-hidden="true">
            <span />
            <span />
          </span>
          <h1 className={styles.brandName}>Sentiers</h1>
        </div>
        {/*
          Sur grand écran seulement. Au téléphone, même raccourcie, la phrase
          prenait six lignes en gros texte : l'en-tête montait à 190 px sur 640
          et poussait le zoom sous « Ma position » (#584). Tranché par Cédric
          le 31/10 : la promesse y vit dans « À propos ».
        */}
        <p className={styles.privacy}>
          Aucune de vos sorties ne quitte votre appareil&nbsp;; la forme d’un
          itinéraire que vous importez ou tracez, si. Ni compte, ni serveur, ni
          télémétrie.
        </p>
        {/*
          Une vraie page, servie telle quelle : un lien partagé doit s'ouvrir
          chez quelqu'un qui n'a rien installé, et être indexable. C'est le
          seul endroit qui explique ce que le produit fait de différent.

          Sur téléphone il vit dans le pied du panneau, pas ici : mesuré, il
          coûtait 50 px de carte dans l'en-tête, et une page marketing ne
          passe pas avant la carte (docs/AUDIT_MOBILE.md, constat M2).
        */}
        <a
          className={`btn-sur-sombre ${styles.pourquoiEntete}`}
          href="pourquoi.html"
          data-testid="pourquoi-link"
        >
          Pourquoi Sentiers
        </a>
        <button
          type="button"
          className="btn-sur-sombre"
          data-testid="about-open"
          onClick={() => {
            ouvrirAPropos()
          }}
        >
          À propos
        </button>
      </header>

      <OfflineBanner />
      <UpdateBanner />

      {dbWarning && (
        <AvisDuMessage
          ton="attention"
          message={dbWarning}
          defaut="Stockage à vérifier."
          role="alert"
          testId="db-warning"
        />
      )}

      <div ref={layoutRef} className={styles.layout} data-testid="layout">
        {/* Au bureau, en tête du panneau qu'elle commande, et repliée avec lui
            (#736) ; avant lui dans le document, pour que Tab suive l'œil. Au
            téléphone, elle est fixée en bas et vient après le contenu. */}
        {panneauLarge && !panneauReplie && barreOnglets}
        <aside
          ref={panneauRef}
          className={`${styles.sidebar} ${styles[position]}`}
          aria-label={filtrage ? 'Contenu de l’onglet' : 'Panneau de contrôle'}
          data-testid="sidebar"
          data-position={position}
          data-onglet={ongletActif}
          id="panneau-de-controle"
          hidden={panneauLarge && panneauReplie}
        >
          {/*
            Repli du panneau sur grand écran. Sous 800 px la poignée fait
            déjà ce travail depuis l'audit mobile ; au-dessus, la colonne
            prenait 390 px de carte sans qu'aucun geste ne puisse la rendre.
            Ce bouton n'existe qu'au-dessus du point de rupture, et son
            pendant `.rendrePanneau` n'existe qu'une fois replié : les deux
            conditions dérivent du même booléen, jamais recopiées.
          */}
          {/* Pas tant qu'une sortie retrouvée tient le panneau ouvert : sans effet (#1012). */}
          {!sortieReprise && (
            <button
              type="button"
              className={styles.replier}
              data-testid="panneau-replier"
              aria-label="Replier le panneau et agrandir la carte"
              aria-controls="panneau-de-controle"
              aria-expanded={true}
              onClick={() => {
                rendreLeFocusA(parTestId('panneau-rendre'))
                void setPanneauReplie(true)
              }}
            >
              ‹
            </button>
          )}
          {/*
            Poignée de la feuille : n'existe qu'en dessous de 800 px (masquée
            en CSS au-dessus). Un seul bouton pour trois positions, dont le
            libellé annonce ce qu'il va faire plutôt que l'état courant.
          */}
          <button
            ref={poigneeRef}
            type="button"
            className={styles.poignee}
            data-testid="sheet-handle"
            aria-expanded={position !== 'repliee'}
            onClick={() => {
              setFeuille(SUIVANTE[position])
            }}
          >
            <span className={styles.poigneeBarre} aria-hidden="true" />
            <span
              className={styles.poigneeTexte}
              data-testid="sheet-handle-texte"
            >
              <PoigneeTexte pourcentage={globalPct} />
            </span>
            {/* À la suite du texte peint, et non à sa place : le nom doit
                contenir ce qui se lit (WCAG 2.5.3), et un `aria-label`
                taisait le pourcentage (#1110). */}
            <span className="sr-only">, {ACTION[position]}</span>
          </button>
          {/*
            Tout ce que la feuille repliée ne montre pas vit ici, dans un seul
            conteneur, pour qu'une seule ligne le mette hors d'atteinte. La
            poignée reste dehors : c'est le seul geste qui rouvre.

            La grille et son écart sont repris à l'identique du panneau — le
            conteneur ne change rien à la mise en page, il ne fait que donner
            une prise.
          */}
          <div ref={contenuRef} className={styles.contenuFeuille}>
            <DemoBanner />
            {/* Le mode simple cache, il n'enlève pas : la carte, les traces et
              le tableau de bord restent, tout le reste se replie (#173). */}
            {sections.zone && visible('zone') && (
              <Ancre section="zone">
                <ZonePicker />
              </Ancre>
            )}
            {sections.enregistrement && visible('enregistrement') && (
              <Ancre section="enregistrement">
                <Enregistreur />
              </Ancre>
            )}
            {sections.traces && visible('traces') && (
              <Ancre section="traces">
                <TrackManager
                  onVoirLaProgression={() => {
                    changerDOnglet('progression')
                  }}
                />
              </Ancre>
            )}
            {sections.itineraires && visible('itinerairesPerso') && (
              <Ancre section="itinerairesPerso">
                <CustomItineraries />
              </Ancre>
            )}
            {filtrage &&
              ongletActif === 'progression' &&
              !hasZoneData &&
              !zoneLoading &&
              (aucunObjectif || !sections.objectifs) && (
                <ProgressionSansZone
                  zoneChoisie={zoneKey !== null || zoneEnErreur}
                  onChoisirUneZone={() => {
                    changerDOnglet('carte')
                  }}
                />
              )}
            {sections.tableauDeBord && visible('tableauDeBord') && (
              <Ancre section="tableauDeBord">
                <Dashboard
                  onAjouterDesSorties={allerImporter}
                />
              </Ancre>
            )}
            {sections.objectifs && visible('objectifs') && (
              <Ancre section="objectifs">
                <Objectifs />
              </Ancre>
            )}
            {sections.historique && visible('historique') && (
              <Ancre section="historique">
                <History />
              </Ancre>
            )}
            {/* Collée à la liste : ses filtres la commandent (#760). */}
            {sections.trouverUneSortie && visible('trouverUneSortie') && (
              <Ancre section="trouverUneSortie">
                <DiscoveryFiltersPanel />
              </Ancre>
            )}
            {sections.itineraires && visible('listeItineraires') && (
              <Ancre section="listeItineraires">
                <ItineraryList />
              </Ancre>
            )}
            {/*
              « Affichage » juste avant les réglages, et hors de toute
              condition de section : au téléphone, il arrive ainsi en tête de
              l'onglet Réglages (#576, tranché par Cédric le 21/10 — Jeanine
              le trouvait en dernier), et reste visible dans les deux modes,
              sans quoi le mode simple serait un piège dont on ne sort pas.
              Sur les autres onglets, il reste au bas du panneau — déplié
              lui aussi, sous le contenu de l'onglet.
            */}
            <div data-ancre={ANCRE_AFFICHAGE}>
              <ModeSwitch />
            </div>
            {sections.reglages && visible('reglages') && (
              <Ancre section="reglages">
                <Settings />
              </Ancre>
            )}
            {sections.claude && visible('claude') && (
              <Ancre section="claude">
                <ReglageClaude />
              </Ancre>
            )}
            {sections.sauvegarde && visible('sauvegarde') && (
              <Ancre section="sauvegarde">
                <Backup />
              </Ancre>
            )}
            <InstallButton />
            <footer className={styles.footer} data-testid="pied-panneau">
              <a
                className={styles.pourquoiPied}
                href="pourquoi.html"
                data-testid="pourquoi-link-pied"
              >
                Pourquoi Sentiers&nbsp;?
              </a>
              {/* Au pied et non dans l'en-tête : à 320 px ou à 200 %, il
                  le faisait passer à la ligne ou déborder. */}
              <Version />
              {/*
                Composé, plus recopié (issue #386). La formule de l'IGN change
                au passage : ce pied disait « Fond de carte © IGN (Etalab
                2.0) » là où la carte disait « Fond © IGN (Plan IGN, licence
                ouverte Etalab) ». Deux phrases pour une même licence, et
                aucun diff ne les montrait ensemble — c'est le §4ter. La
                phrase composée garde les deux moitiés justes : le nom du
                produit, et le « 2.0 » que la carte omettait.
              */}
              {attributionTexte(OSM, IGN)} · {MARQUES_FFRANDONNEE}
            </footer>
          </div>
        </aside>
        {panneauLarge && panneauReplie && (
          <button
            type="button"
            className={styles.rendrePanneau}
            data-testid="panneau-rendre"
            aria-controls="panneau-de-controle"
            aria-expanded={false}
            onClick={() => {
              rendreLeFocusA(parTestId('panneau-replier'))
              void setPanneauReplie(false)
            }}
          >
            {/*
              Un chevron sans nom, large de 28 px, collé au bord : replier le
              panneau se fait par curiosité, le retrouver était plus difficile
              (AUDIT_UX.md, constat U13 — défaut introduit la veille par la
              PR #213). Il se nomme maintenant, et il porte ce que le panneau
              contient plutôt qu'un mot d'interface : c'est la même phrase que
              la poignée de la feuille sur téléphone, pour la même raison.

              Et c'est désormais le **même composant**, ce que le commentaire
              ci-dessus promettait déjà. Sur grand écran, panneau replié, rien
              ne disait qu'une sortie s'enregistrait : la barre d'onglets, qui
              porte le témoin sur téléphone, est repliée avec le panneau. Deux
              surfaces, une seule règle.
            */}
            <span aria-hidden="true">›</span>
            <span
              className={styles.rendrePanneauTexte}
              data-testid="panneau-rendre-texte"
            >
              <PoigneeTexte pourcentage={globalPct} />
            </span>
          </button>
        )}
        <main className={styles.main}>
          <AnnonceDeZone
            choixHorsDAtteinte={
              contenuHorsDAtteinte(position, compact) ||
              (panneauLarge && panneauReplie) ||
              !visible('zone')
            }
          />
          <Suspense
            fallback={
              <Avis ton="attente" mot="Chargement de la carte…" className={styles.mapLoading} />
            }
          >
            <MapView />
          </Suspense>
          {guideDemarrageVisible(donnees, guideFerme, guideDemande) && (
            <EmptyState
              onAjouterDesSorties={allerImporter}
              avecExemple={guideDisponible(donnees)}
            />
          )}
          {rappelGuideVisible(donnees, guideFerme, guideDemande) && (
            <button
              type="button"
              className={`btn-carte ${styles.rappelGuide}`}
              data-testid="onboarding-rouvrir"
              onClick={() => {
                // Le rappel part, le guide revient : le focus va à son « × » (#752).
                rendreLeFocusA(parTestId('onboarding-fermer'))
                void setGuideFerme(false)
              }}
            >
              Guide de démarrage
            </button>
          )}
          <ItineraryCard />
          <ItineraryDetail />
          <RouteDrawer />
          <LocateButton
            avant={
              enregistrement.etat !== 'repos' ? (
                !alerteDeSortieEnVue && <SignalPerduSurLaCarte />
              ) :
              onglets &&
              ongletActif !== 'sorties' &&
              // Fiche ouverte au téléphone, la carte n'a plus qu'une bande :
              // ▶ y rencontrait le zoom (« − » recouvert, #584). On y lit un
              // itinéraire ; le départ rapide revient à la fermeture.
              !(compact && detailOuvert !== null) && (
                <DemarrerRapide
                  nomme={!hasZoneData}
                  onDemarrer={() => {
                    // ▶ s'efface dès que la sortie court (#1002).
                    rendreLeFocusA(parTestId('sortie-pause'), parTestId('sheet-handle'))
                    changerDOnglet('sorties')
                  }}
                />
              )
            }
          />
        </main>
      </div>

      {/*
        Le crédit qui ne part que sur le papier (issue #386).

        `@media print` masque la carte — donc le contrôle d'attribution de
        MapLibre — et le pied du panneau, qui portait le seul autre crédit.
        Une fiche de route sortait de l'imprimante sans rien devoir à
        personne, alors que sa distance, son dénivelé, son profil et ses
        points d'intérêt viennent tous d'OpenStreetMap et de l'IGN. L'ODbL
        demande le crédit sur toute production dérivée, et une feuille
        distribuée à un groupe en est une.

        `Relief` et non `Fond` : il n'y a pas de carte sur la feuille, mais
        il y a le profil altimétrique.

        Caché à l'écran par `src/index.css`, jamais par un attribut : c'est
        la feuille de style qui décide des supports, et le §1bis demande
        qu'un test mesure ce qui est **peint** plutôt que ce qui existe.
      */}
      <footer
        className={styles.attributionImpression}
        data-testid="attribution-impression"
      >
        {attributionTexte(
          ...creditsImprimes(
            [...itineraires, ...itinerairesPerso].find(
              (i) => i.osmRelationId === detailOuvert,
            ) ?? null,
            [...itineraires, ...itinerairesPerso],
          ),
        )}{' '}
        ·{' '}
        {MARQUES_FFRANDONNEE}
      </footer>

      {compact && barreOnglets}

      <About />
    </div>
  )
}

export default App
