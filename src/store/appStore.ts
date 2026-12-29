import { baseProtegee } from './baseProtegee.ts'
import { create } from 'zustand'
import type { Lieu } from '../core/geocode.ts'
import type { ParcoursDeclare } from '../core/declaratif.ts'
import { outingHighlights, type OutingHighlight } from '../core/outing.ts'
import { estModeAffichage, lireDrapeau } from '../core/affichage.ts'
import {
  apiDuNavigateur,
  demanderPersistance,
  etatDuStockage,
  type EtatDuStockage,
} from '../core/stockage.ts'
import {
  crossedMilestones,
  DEFAULT_COMPLETION_PCT,
  franchissementTientEncore,
  normalizeCompletionPct,
} from '../core/milestones.ts'
import type { PointOfInterest } from '../core/types.ts'
import type { MatchResult } from '../core/matching.ts'
import {
  creerTrancheSortie,
  etatSortieInitial,
  type ActionsSortie,
  type EtatSortie,
} from './enregistrementSlice.ts'
import { creerOubliDeZone } from './oubliDeZone.ts'
import { creerIdentifiantsPerso } from './identifiantsPerso.ts'
import { numerosDesignes, oublierLesReferences } from './referencesPerso.ts'
import {
  lireObjectifs,
  OBJECTIFS_AU_REPOS,
  trancheObjectifs,
  type ActionsObjectifs,
  type EtatObjectifs,
} from './trancheObjectifs.ts'
import { creerVeilleGeo } from './veilleGeo.ts'
import { GEO_OPTIONS, carteApresErreur } from '../core/geolocation.ts'
import type { Itinerary, Track, UserPosition } from '../core/types.ts'
import { DEFAULT_TOLERANCE_METERS, STEP_METERS } from '../core/types.ts'
import { lireTolerance } from '../core/tolerance.ts'
import {
  openSentiersDb,
  DbError,
  type SentiersDb,
} from '../db/database.ts'
import { restaurerLaDerniereZone } from './restaurationDeZone.ts'
import {
  creerEnregistreurDeReglage,
  oublierReglagesTouches,
  repriseAuDemarrage,
} from './reglagesPersistants.ts'
import {
  AFFICHAGE_PAR_DEFAUT,
  trancheAffichage,
  type ActionsAffichage,
  type EtatAffichage,
} from './trancheAffichage.ts'
import {
  TRACE_VIDE,
  TRACE_PERIMEE,
  trancheTrace,
  type ActionsTrace,
  type EtatTrace,
} from './trancheTrace.ts'
import { poisDeZoneVides, reponseEncoreValable } from './poisDeZone.ts'
import { apparierReseauEtPersos } from './apparierReseauEtPersos.ts'
import { apparierLaProgression } from './comptageDuFond.ts'
import {
  FICHE_FERMEE,
  trancheFiche,
  type ActionsFiche,
  type EtatFiche,
} from './trancheFiche.ts'
import { downloadBlob } from '../lib/download.ts'
import { trancheZone } from './trancheZone.ts'
import { fetchLocalBoucles } from './sourcesLocales.ts'
import {
  RECHERCHE_AU_REPOS,
  trancheRecherche,
  type ActionsRecherche,
  type EtatRecherche,
} from './rechercheDeLieu.ts'
import { trancheSauvegarde } from './trancheSauvegarde.ts'
import { restaurerEtDire } from './sauvegardeDeposee.ts'
import { DEMONSTRATION_AU_REPOS, trancheDemonstration, type AvisDeDemonstration } from './trancheDemonstration.ts'
export type { DoublonEnAttente } from './trancheImport.ts'
import {
  trancheImport,
  IMPORT_AU_REPOS,
  type ActionsImport,
  type EtatImport,
} from './trancheImport.ts'
import { assemblerPourLAppariement } from '../core/segmentsDeTrace.ts'
import {
  trancheSortiesReseau,
  SORTIES_RESEAU_AU_REPOS,
  type ActionsSortiesReseau,
  type EtatSortiesReseau,
} from './trancheSortiesReseau.ts'

/**
 * Les réglages que la personne a changés depuis l'ouverture de l'application.
 *
 * `init()` relit IndexedDB, ce qui prend quelques centaines de millisecondes,
 * et applique ensuite ce qu'il y a trouvé. Entre les deux, un clic est
 * possible — et il était écrasé sans un mot. Mesuré : sous la charge de la
 * suite e2e complète, fermer le guide de démarrage dans la première seconde
 * le rouvrait tout seul.
 *
 * Le même piège avait déjà été fermé pour les traces, trois lignes plus bas
 * dans `init` : « fusion, jamais remplacement ». Il restait ouvert pour les
 * réglages, et je l'ai rouvert d'un cran de plus en y ajoutant deux drapeaux
 * sans relire ce commentaire (revue du sprint 6).
 *
 * Un ensemble nommé, consulté par `init`, plutôt qu'une condition recopiée
 * sur chacun des réglages (CLAUDE.md §4).
 */
/**
 * Réunit ce qui vient de la base et ce qui est déjà en mémoire, sans doublon.
 * Les entrées mémoire absentes de la base — importées pendant que celle-ci se
 * lisait — sont conservées à la suite.
 */
function fusionner<T extends { id: string } | { osmRelationId: number }>(
  base: T[],
  memoire: T[],
): T[] {
  const cle = (element: T): string =>
    'id' in element ? element.id : String(element.osmRelationId)
  const connus = new Set(base.map(cle))
  return [...base, ...memoire.filter((element) => !connus.has(cle(element)))]
}


/** Étape affichée pendant zoneLoading, pour un retour visuel non figé. */
type ZoneLoadStage = 'extrait' | 'requesting' | 'retrying' | 'processing' | null

/**
 * Une trace mise de côté parce qu'elle ressemble à une autre déjà importée.
 *
 * On garde la trace toute prête plutôt que le fichier : « importer quand
 * même » n'a alors plus rien à relire, ni à risquer d'échouer une seconde
 * fois.
 */

interface AppState
  extends
    EtatObjectifs,
    ActionsObjectifs,
    EtatSortie,
    ActionsSortie,
    EtatTrace,
    ActionsTrace,
    EtatFiche,
    ActionsFiche,
    EtatImport,
    ActionsImport,
    EtatAffichage,
    ActionsAffichage,
    EtatRecherche,
    ActionsRecherche,
    EtatSortiesReseau,
    ActionsSortiesReseau, AvisDeDemonstration {
  // Persistance
  db: SentiersDb | null
  dbWarning: string | null

  // Zone chargée
  zoneKey: string | null
  zoneLabel: string | null
  itineraries: Itinerary[]
  zoneFetchedAt: string | null
  zoneLoading: boolean
  /** La zone qu'on vient de choisir, tant qu'elle charge : la carte s'y rend (#774). */
  zoneDemandee: string | null
  /**
   * Les POI de la zone entière (issue #156), et ce qu'on en sait.
   *
   * Chargés **à la demande**, en une requête, jamais au chargement de la
   * zone : c'est une interrogation d'Overpass de plus, et #283 a montré ce
   * que coûte une requête lancée sans que personne l'ait demandée.
   */
  poisZone: PointOfInterest[]
  poisZoneLoading: boolean
  /**
   * `true` quand Overpass a rendu exactement son plafond de POI — donc
   * probablement pas tout. La liste doit le dire : sans ça, elle annoncerait
   * « pas d'eau » pour des itinéraires que la requête n'a pas eu la place de
   * couvrir.
   */
  poisZoneTronque: boolean
  /** Étape en cours pendant zoneLoading, pour un retour visuel non figé. */
  zoneLoadStage: ZoneLoadStage
  /** Octets reçus du serveur Overpass pendant l'étape de téléchargement. */
  zoneLoadBytes: number
  /** Compte rendu du dernier import de sauvegarde, à afficher puis effacer. */
  backupMessage: string | null
  sauvegardeErreur: string | null


  /**
   * Itinéraires déclarés parcourus, sans trace GPX (issue #158).
   *
   * Volontairement à côté de `matching` et non dedans : le déclaratif
   * n'entre pas dans le pipeline, donc « prochaine sortie », les tronçons
   * restants et les séries continues l'ignorent par construction.
   */
  parcoursDeclares: ParcoursDeclare[]
  /** Coche un itinéraire comme parcouru, avec une date approximative. */
  declarerParcours: (itineraryId: number, date: string | null) => Promise<void>
  /** Décoche : on peut s'être trompé de sentier. */
  retirerParcoursDeclare: (itineraryId: number) => Promise<void>
  zoneError: string | null

  // Traces GPX
  tracks: Track[]
  /**
   * Une démonstration est en cours (issue #172).
   *
   * Elle ne touche jamais la base : ses itinéraires et ses sorties vivent en
   * mémoire, le temps de montrer à quoi ressemble un tableau de bord rempli.
   * Un rechargement n'en laisse rien, et une sauvegarde ne peut pas
   * l'emporter par mégarde.
   */
  demonstration: boolean
  /**
   * État du stockage : mode persistant obtenu, espace utilisé (issue #169).
   * Null tant que rien n'a été mesuré.
   */
  stockage: EtatDuStockage | null
  // Les quatre réglages d'écran viennent de `EtatAffichage` (§155).

  // Itinéraires créés par l'utilisateur (réseau PERSO, ids négatifs)
  customItineraries: Itinerary[]

  // Matching
  toleranceMeters: number
  /** Seuil « bouclé », choisi par l'utilisateur (voir core/milestones). */
  completionPct: number
  matching: MatchResult | null
  /** Résultats des itinéraires persos, hors stats globales OSM. */
  customMatching: MatchResult | null
  matchingBusy: boolean

  // UI
  selectedItineraryId: number | null
  /** Avancement d'un import multi-fichiers, pour que l'attente ait un sujet. */
  /**
   * Vrai quand la zone affichée vient du cache au démarrage, et non d'un clic
   * de l'utilisateur pendant cette session. C'est ce qui distingue « je
   * reviens voir ma progression » de « je suis en train de choisir ».
   */
  zoneRestoredAtStartup: boolean
  /** Jalon franchi lors du dernier recalcul, à annoncer une fois. */
  celebration: { itineraryId: number; milestone: number } | null
  /** Ce qu'une sortie a apporté, calculé à la demande (trace dépliée). */
  outingDetail: {
    trackId: string
    highlights: OutingHighlight[]
    loading: boolean
  } | null

  // Position de l'utilisateur (API du navigateur, jamais transmise)
  /**
   * La sortie en cours d'enregistrement (issue #152).
   *
   * Une seule à la fois : on ne marche pas deux sentiers en même temps.
   * L'état et les actions vivent dans `enregistrementSlice.ts` — le store
   * ne fait que les héberger et leur prêter cinq fonctions.
   */
  userPosition: UserPosition | null
  geoWatching: boolean
  geoError: string | null

  init: () => Promise<void>
  loadZone: (zoneId: string, options?: { force?: boolean }) => Promise<void>
  /** Charge en une requête les POI de toute la zone (issue #156). */
  chargerPoisDeLaZone: () => Promise<void>
  loadRef: (ref: string, options?: { force?: boolean }) => Promise<void>
  /**
   * Recharge la zone affichée depuis le réseau, quelle que soit sa nature.
   * Savoir de quelle sorte de zone il s'agit appartient au magasin : le
   * bouton « Actualiser » ne peut pas deviner, et se trompait en silence.
   */
  rafraichirZone: () => Promise<void>
  /** Interrompt le chargement de zone en cours (l'appel réseau peut continuer
   *  en arrière-plan, mais son résultat n'est plus appliqué à l'UI). */
  cancelZoneLoad: () => void
  /** Écrit une sauvegarde complète (traces, itinéraires perso, réglages). */
  exporterSauvegarde: () => Promise<void>
  /** Relit une sauvegarde et la fusionne avec ce qui est déjà là. */
  importerSauvegarde: (file: File) => Promise<void>
  /** Efface le compte rendu du dernier import de sauvegarde. */
  clearBackupMessage: () => void
  /** Charge les itinéraires dans un rayon autour d'un lieu trouvé. */
  loadAutour: (lieu: Lieu, options?: { force?: boolean; rayon?: number }) => Promise<void>
  /**
   * Ajoute les boucles locales open data à la zone affichée.
   *
   * Dans le type parce que le démarrage la rappelle sur la dernière zone
   * restaurée — pas parce qu'un test s'en sert (§4bis).
   */
  mergeLocalBoucles: (zoneKey: string) => Promise<void>
  setTolerance: (value: number) => Promise<void>
  setCompletionPct: (value: number) => Promise<void>
  selectItinerary: (id: number | null) => void
  toggleOutingDetail: (trackId: string) => Promise<void>
  dismissCelebration: () => void
  /** Passe outre le dédoublonnage et ajoute la trace pour de bon. */
  /** Retire la proposition sans rien importer. */
  /** Retire toutes les propositions d'un coup (réimport d'une archive entière). */
  /** Montre un tableau de bord rempli, sans rien demander à l'utilisateur. */
  demarrerDemonstration: () => Promise<void>
  /** Efface la démonstration et rend l'application à son état réel. */
  quitterDemonstration: () => Promise<void>
  /**
   * Arrête la démonstration sans détruire ce qui est réel.
   *
   * Les itinéraires affichés pendant une démonstration ne sont pas fictifs :
   * ce sont les boucles open data de la Métropole. Seules les sorties le
   * sont. Les effacer en même temps que le drapeau détruisait des données
   * réelles — et l'utilisateur qui suivait le bandeau (« importez vos
   * propres traces ») se retrouvait devant un écran muet.
   */
  arreterDemonstration: () => Promise<void>
  /** Mesure l'espace occupé et le mode de stockage obtenu. */
  rafraichirStockage: () => Promise<void>
  toggleGeolocation: () => void
}

let recomputeSequence = 0
let outingSequence = 0
/**
 * Pourcentages du calcul précédent, pour repérer un jalon franchi. Remis à
 * null au changement de zone : on n'annonce pas comme un exploit ce qu'on
 * vient simplement de charger.
 */
let pctsPrecedents: Map<number, number> | null = null
/**
 * Ouverture d'IndexedDB en cours, s'il y en a une. Sert à faire patienter les
 * écritures lancées pendant le démarrage plutôt qu'à les perdre (baseOuverte).
 */
let ouvertureBase: Promise<SentiersDb> | null = null
/**
 * La persistance n'est demandée qu'une fois par session, et seulement
 * lorsqu'il y a quelque chose à protéger (issue #169).
 *
 * La demander à l'ouverture n'aurait aucun sens pour un visiteur qui n'a
 * rien déposé : elle serait refusée ou ignorée, et l'occasion perdue — le
 * critère d'octroi tient à l'engagement avec le site.
 */
let persistanceDemandee = false
async function protegerLeStockage(): Promise<void> {
  if (persistanceDemandee) return
  persistanceDemandee = true
  await demanderPersistance(apiDuNavigateur())
}

/**
 * Quitte la démonstration avant toute opération qui touche aux données
 * réelles — import, export, restauration, déclaration d'un parcours,
 * tracé à la main.
 *
 * Nommé plutôt que recopié : le premier passage avait couvert l'import et
 * l'export mais oublié la restauration, et une garde qu'on récrit à la main
 * à chaque appel finit toujours par manquer quelque part.
 */
async function sortirDeLaDemonstration(
  get: () => Pick<AppState, 'demonstration' | 'arreterDemonstration'>,
): Promise<void> {
  if (get().demonstration) await get().arreterDemonstration()
}

export const useAppStore = create<AppState>()((set, get) => {
  /**
   * Un seul suivi de position pour deux usages : la carte, qui montre où
   * l'on est, et l'enregistrement, qui retient par où l'on est passé. Le
   * comptage des demandeurs vit dans `veilleGeo.ts`, où il s'éprouve sans
   * navigateur.
   *
   * L'ordre des deux consommateurs compte : l'enregistrement passe avant le
   * recentrage de la carte, parce que perdre un point coûte plus cher qu'un
   * cadrage tardif.
   */
  const veille = creerVeilleGeo({
    geolocation: () =>
      'geolocation' in navigator ? navigator.geolocation : null,
    options: GEO_OPTIONS,
    surPosition: (position) => {
      sortie.surPosition(position)
      positionPourLaCarte(position)
    },
    surErreur: (erreur) => {
      sortie.surErreurGeo(erreur)
      erreurPourLaCarte(erreur)
    },
  })

  /**
   * L'enregistrement d'une sortie (issue #152), avec des ports étroits.
   *
   * Cinq fonctions, et pas le store entier : c'est ce qui permet de dérouler
   * la mécanique complète dans un test unitaire — file d'écriture, compteur
   * de points, reprise après un onglet tué, pause sur localisation refusée.
   */
  const sortie = creerTrancheSortie({
    lire: () => get(),
    poser: (partiel) => {
      set(partiel)
    },
    base: () => get().db,
    rangerTrace: async (trace) => {
      set((etat) => ({ tracks: [...etat.tracks, trace] }))
      const base = get().db
      let ecrite = false
      if (base) {
        try {
          await base.saveTrack(trace)
          ecrite = true
        } catch {
          // Quota dépassé : la trace reste en mémoire pour cette session, et
          // la tranche garde le tampon qui permettra de la retrouver (#560).
        }
      }
      await recompute()
      return ecrite
    },
    quitterDemonstration: () => {
      void sortirDeLaDemonstration(get)
    },
    veille,
  })

  // Un seul distributeur de numéros perso, après la lecture de la base (#543).
  const { lectureCommencee, identifiantsPerso } = creerIdentifiantsPerso(
    () => get().customItineraries,
    () => numerosDesignes(get()),
  )

  async function recompute(): Promise<void> {
    const { itineraries, customItineraries, tracks, toleranceMeters } = get()
    const sequence = ++recomputeSequence
    // Repères de mesure (issue #539) : `matchingBusy` ne se peint pas de
    // façon fiable en e2e — rien ne garantit qu'un rendu intervienne entre
    // les deux `set`, qu'il s'agisse du relais au worker ou du repli
    // synchrone. `performance.mark` ne dépend d'aucun rendu.
    performance.mark('sentiers:recompute:debut')
    set({ matchingBusy: true })
    // Bout à bout, sans relier deux traces ni deux tronçons (#560).
    const { trackPoints, trackTimes, coupures } =
      assemblerPourLAppariement(tracks)
    const computedAt = new Date().toISOString()
    const { result, customResult } = await apparierLaProgression({
      itineraries,
      customItineraries,
      trackPoints,
      trackTimes,
      coupures,
      toleranceMeters,
      stepMeters: STEP_METERS,
      computedAt,
    })
    // N'applique que le calcul le plus récent (l'utilisateur a pu re-régler).
    if (sequence === recomputeSequence) {
      const franchis = pctsPrecedents
        ? crossedMilestones(pctsPrecedents, result.results)
        : []
      pctsPrecedents = new Map(
        result.results.map((r) => [r.itineraryId, r.pct]),
      )
      // Un seul franchissement annoncé à la fois : le plus haut. L'annonce
      // reste ensuite jusqu'à ce que l'utilisateur la referme — mais pas
      // au-delà de ce qu'elle raconte. L'effacer à chaque calcul la faisait
      // disparaître dans la seconde, à cause d'un recalcul de fond qu'on
      // n'avait pas demandé (démarrage, arrivée des boucles locales).
      const annonceEnCours = get().celebration
      const celebration =
        franchis[0] ??
        (annonceEnCours &&
        franchissementTientEncore(annonceEnCours, result.results)
          ? annonceEnCours
          : null)
      performance.mark('sentiers:recompute:fin')
      set({
        matching: result,
        customMatching: customResult,
        matchingBusy: false,
        celebration,
      })
    }
  }

  function setItineraries(
    zoneKey: string,
    zoneLabel: string,
    itineraries: Itinerary[],
    fetchedAt: string,
  ): void {
    // Un chargement explicite : ce n'est plus la zone restaurée au démarrage.
    set({ zoneRestoredAtStartup: false })
    // Nouvelle zone : les pourcentages précédents ne veulent plus rien dire,
    // et le bilan de sortie ouvert nomme des itinéraires qui ne sont plus là.
    pctsPrecedents = null
    set({
      celebration: null,
      outingDetail: null,
      // Le tracé en cours nomme des nœuds de l'ancienne zone, et il est peint
      // par la carte tant qu'on ne le retire pas (#451).
      ...TRACE_PERIMEE,
      // Les points d'intérêt chargés sont ceux de l'ancienne zone (#837).
      ...poisDeZoneVides(),
      zoneKey,
      zoneLabel,
      itineraries,
      zoneFetchedAt: fetchedAt,
      zoneLoading: false,
      zoneLoadStage: null,
      zoneLoadBytes: 0,
      zoneError: null,
      selectedItineraryId: null,
    })
    get().fermerLaFicheOrpheline()
  }

  /**
   * La base, une fois ouverte — en patientant si son ouverture est en cours.
   *
   * Au démarrage, `openSentiersDb()` prend quelques centaines de
   * millisecondes pendant lesquelles l'utilisateur clique déjà. Les écritures
   * lancées dans cette fenêtre trouvaient `db` à null et étaient perdues
   * sans erreur : la zone n'était pas mise en cache, et la visite suivante
   * repartait pour une interrogation complète d'Overpass.
   *
   * Rend `null` sans attendre si aucune ouverture n'est en cours — un store
   * dont `init()` n'a jamais été appelé ne doit pas se figer.
   */
  async function baseOuverte(): Promise<SentiersDb | null> {
    const dejaLa = get().db
    if (dejaLa) return dejaLa
    if (ouvertureBase) {
      try {
        await ouvertureBase
      } catch {
        // L'échec est déjà signalé par init() via dbWarning.
      }
    }
    return get().db
  }

  async function persistLastZone(zoneKey: string): Promise<void> {
    const db = await baseOuverte()
    if (db) await db.setSetting('lastZoneKey', zoneKey)
  }

  /*
    L'oubli d'une zone en cache est une fonction nommée, partagée par les
    trois chemins forcés. Elle vit dans `oubliDeZone.ts` avec le pourquoi :
    deux des trois copies la faisaient sur `get().db`, encore `null` pendant
    l'ouverture, et n'effaçaient donc rien au démarrage (§4, issue #437).
  */
  const oublierLaZoneEnCache = creerOubliDeZone({ baseOuverte })

  /*
    L'écriture des réglages est une fonction nommée, partagée par les
    objectifs, la tolérance, le seuil de complétion et les quatre réglages
    d'écran. Elle vit dans `reglagesPersistants.ts` avec le registre de ce
    qui a été touché et la règle de reprise : les trois n'ont de sens
    qu'ensemble, et les séparer laissait à chaque appelant le soin de les
    enchaîner dans le bon ordre (§4).
  */
  const enregistrerReglage = creerEnregistreurDeReglage({ baseOuverte })

  /*
    La recherche de lieu, tenue à part pour que la zone puisse la refermer.

    `effacerLieux` est passée à `trancheZone` en dépendance nommée : c'est
    elle qui invalide une réponse de géocodage encore en vol, et l'écrire à
    la main dans `loadAutour` laissait la liste se rouvrir toute seule
    par-dessus la zone demandée (#454).
  */
  const recherche = trancheRecherche({ set })

  return {
    db: null,
    dbWarning: null,
    zoneKey: null,
    zoneLabel: null,
    itineraries: [],
    zoneFetchedAt: null,
    zoneLoading: false,
    zoneDemandee: null,
    ...poisDeZoneVides(),
    zoneLoadStage: null,
    zoneLoadBytes: 0,
    zoneError: null,
    tracks: [],
    ...SORTIES_RESEAU_AU_REPOS,
    ...trancheSortiesReseau({ set }),
    ...IMPORT_AU_REPOS,
    ...DEMONSTRATION_AU_REPOS,
    stockage: null,
    ...AFFICHAGE_PAR_DEFAUT,
    backupMessage: null,
    sauvegardeErreur: null,
    ...RECHERCHE_AU_REPOS,
    ...OBJECTIFS_AU_REPOS,
    parcoursDeclares: [],
    customItineraries: [],
    toleranceMeters: DEFAULT_TOLERANCE_METERS,
    completionPct: DEFAULT_COMPLETION_PCT,
    matching: null,
    customMatching: null,
    matchingBusy: false,
    selectedItineraryId: null,
    zoneRestoredAtStartup: false,
    celebration: null,
    outingDetail: null,
    ...FICHE_FERMEE,
    focusTarget: null,
    focusBounds: null,
    ...TRACE_VIDE,
    userPosition: null,
    geoWatching: false,
    geoError: null,
    ...etatSortieInitial(),

    async init() {
      const lectureFaite = lectureCommencee()
      sortie.attendreLeTampon()
      let db: SentiersDb | null = null
      try {
        ouvertureBase = openSentiersDb().then((base) => baseProtegee(base, protegerLeStockage))
        db = await ouvertureBase
        set({ db })
      } catch (error) {
        set({
          dbWarning:
            error instanceof DbError
              ? error.message
              : 'Le stockage local est indisponible : vos données ne seront pas conservées.',
        })
      }
      // Avant les traces : « Démarrer » est déjà à l'écran (#1000).
      await sortie.reprendreAuDemarrage(db)
      if (!db) {
        lectureFaite()
        set({ demarrageFini: true }) // #751
        return
      }

      const [
        tracks,
        customItineraries,
        tolerance,
        completion,
        lastZoneKey,
        objectifsBruts,
        declaresEnBase,
        modeBrut,
        grosTexteBrut,
        guideFermeBrut,
        panneauReplieBrut,
        annonceCalculBrut,
        poisEmportes,
      ] = await Promise.all([
        db.listTracks(),
        db.listCustomItineraries(),
        db.getSetting('toleranceMeters'),
        db.getSetting('completionPct'),
        db.getSetting('lastZoneKey'),
        db.getSetting('objectifs'),
        db.listerParcoursDeclares(),
        db.getSetting('modeAffichage'),
        db.getSetting('grosTexte'),
        db.getSetting('guideFerme'),
        db.getSetting('panneauReplie'),
        db.getSetting('annonceCalculLue'),
        db.listerPoisEmportes(),
      ]).catch((error: unknown) => {
        // Une base illisible ne doit pas laisser un import attendre à vie.
        lectureFaite()
        throw error
      })
      // Fusion, jamais remplacement : lire IndexedDB prend quelques centaines
      // de millisecondes, et l'utilisateur peut avoir déposé un fichier
      // entre-temps. Écraser la liste faisait disparaître sa trace sans un
      // mot — et le même fichier redéposé n'était même plus vu comme doublon.
      // Une démonstration lancée pendant l'ouverture de la base ne doit pas
      // recevoir les vraies données par-dessus : le visiteur qui revient
      // verrait ses sorties réelles et les trois fictives dans la même
      // liste et le même pourcentage, sans avoir rien fait pour cela.
      // `quitterDemonstration` relit la base, donc rien n'est perdu.
      const enDemonstration = get().demonstration
      set((etat) => ({
        tracks: enDemonstration ? etat.tracks : fusionner(tracks, etat.tracks),
        customItineraries: enDemonstration
          ? etat.customItineraries
          : fusionner(customItineraries, etat.customItineraries),
        // Chaque réglage passe par `repriseAuDemarrage` : ce que la
        // personne a changé pendant que la base s'ouvrait l'emporte sur ce
        // que la base contenait. Sans cela, un clic dans la première
        // seconde était annulé sans un mot (revue du sprint 6).
        toleranceMeters: repriseAuDemarrage(
          'toleranceMeters',
          lireTolerance(tolerance), // bornée comme à l'écriture (#670)
          etat.toleranceMeters,
        ),
        completionPct: repriseAuDemarrage(
          'completionPct',
          normalizeCompletionPct(completion),
          etat.completionPct,
        ),
        objectifs: repriseAuDemarrage(
          'objectifs',
          lireObjectifs(objectifsBruts),
          etat.objectifs,
        ),
        /*
          Même raison que pour les traces : cocher un itinéraire pendant que
          la base s'ouvre ne doit pas être annulé sans un mot. Ce qui est
          déjà à l'écran l'emporte, le reste s'ajoute.
        */
        parcoursDeclares: enDemonstration
          ? etat.parcoursDeclares
          : [
              ...etat.parcoursDeclares,
              ...declaresEnBase.filter(
                (d) =>
                  !etat.parcoursDeclares.some(
                    (deja) => deja.itineraryId === d.itineraryId,
                  ),
              ),
            ],
        // Un réglage abîmé ou écrit par une version future ne doit pas
        // imposer un affichage que personne n'a demandé (issue #173).
        modeAffichage: repriseAuDemarrage(
          'modeAffichage',
          estModeAffichage(modeBrut) ? modeBrut : 'complet',
          etat.modeAffichage,
        ),
        grosTexte: repriseAuDemarrage(
          'grosTexte',
          lireDrapeau(grosTexteBrut),
          etat.grosTexte,
        ),
        guideFerme: repriseAuDemarrage(
          'guideFerme',
          lireDrapeau(guideFermeBrut),
          etat.guideFerme,
        ),
        panneauReplie: repriseAuDemarrage(
          'panneauReplie',
          lireDrapeau(panneauReplieBrut),
          etat.panneauReplie,
        ),
        annonceCalculLue: repriseAuDemarrage(
          'annonceCalculLue',
          lireDrapeau(annonceCalculBrut),
          etat.annonceCalculLue,
        ),
      }))
      lectureFaite(poisEmportes)

      // Rattrapage : ce qui a été importé pendant l'ouverture de la base n'y a
      // pas été écrit, faute de base à ce moment-là. Sans cela la trace
      // survivrait à l'affichage mais pas au rechargement suivant.
      const idsEnBase = new Set(tracks.map((trace) => trace.id))
      // Une démonstration lancée pendant l'ouverture de la base n'a rien à
      // faire en base : ce rattrapage écrit ce qui a été importé, pas ce qui
      // a été montré (issue #172).
      const aEcrire = get().demonstration
        ? []
        : get().tracks.filter((candidate) => !idsEnBase.has(candidate.id))
      for (const trace of aEcrire) {
        try {
          await db.saveTrack(trace)
          sortie.traceRattrapee(trace.id)
        } catch {
          // Quota dépassé : la trace reste en mémoire pour cette session.
        }
      }
      const idsCustoms = new Set(
        customItineraries.map((itin) => itin.osmRelationId),
      )
      for (const itineraire of get().customItineraries.filter(
        (candidate) => !idsCustoms.has(candidate.osmRelationId),
      )) {
        try {
          await db.saveCustomItinerary(itineraire)
        } catch {
          // Idem : mémoire seulement.
        }
      }

      // La dernière zone, depuis le cache seul (`restaurationDeZone.ts`) —
      // jamais par-dessus une démonstration, qui mêlerait de vrais
      // itinéraires à des sorties fictives. Les boucles locales sont un
      // fichier du site, pas un service tiers.
      if (typeof lastZoneKey === 'string' && !get().demonstration) {
        const restauree = await restaurerLaDerniereZone(db, lastZoneKey, {
          setItineraries,
          poserMessage: (zoneError) => {
            set({ zoneError })
          },
        })
        if (restauree) set({ zoneRestoredAtStartup: true })
      }
      set({ demarrageFini: true })
      await recompute()
      if (typeof lastZoneKey === 'string' && !get().demonstration) {
        await get().mergeLocalBoucles(lastZoneKey)
      }
    },

    ...trancheObjectifs({ lire: () => get(), set, enregistrerReglage }),

    /*
      Cocher un itinéraire (issue #158).

      L'état part en premier et la base suit, comme partout ailleurs ici :
      c'est la fenêtre décrite par #203, connue et non tranchée. Ce qui
      compte pour cette issue-là, c'est ailleurs — le déclaratif n'entre
      jamais dans `matching`, donc rien de ce qui suppose une géométrie
      réelle ne peut s'en nourrir.
    */
    async declarerParcours(itineraryId, date) {
      await sortirDeLaDemonstration(get)
      const parcours = {
        itineraryId,
        date,
        declareLe: new Date().toISOString(),
      }
      set((etat) => ({
        parcoursDeclares: [
          ...etat.parcoursDeclares.filter((d) => d.itineraryId !== itineraryId),
          parcours,
        ],
      }))
      const db = await baseOuverte()
      if (db) await db.declarerParcours(parcours)
    },

    async retirerParcoursDeclare(itineraryId) {
      await sortirDeLaDemonstration(get)
      set((etat) => ({
        parcoursDeclares: etat.parcoursDeclares.filter(
          (d) => d.itineraryId !== itineraryId,
        ),
      }))
      const db = await baseOuverte()
      if (db) await db.retirerParcoursDeclare(itineraryId)
    },

    async setTolerance(value) {
      const clamped = lireTolerance(value)
      await enregistrerReglage('toleranceMeters', clamped, () => {
        set({ toleranceMeters: clamped })
      })
      await recompute()
    },

    async setCompletionPct(value) {
      // Aucun recalcul : le seuil ne change pas les pourcentages, seulement
      // le mot qu'on met dessus. Les composants le relisent au rendu.
      const seuil = normalizeCompletionPct(value)
      await enregistrerReglage('completionPct', seuil, () => {
        set({ completionPct: seuil })
      })
    },

    selectItinerary(id) {
      set((state) => ({
        selectedItineraryId: id,
        // Changer la sélection depuis la liste ferme une fiche détail
        // ouverte pour un AUTRE itinéraire (elle n'a plus de sujet cohérent).
        ...(state.detailItineraryId !== null && state.detailItineraryId !== id
          ? FICHE_FERMEE
          : {}),
      }))
    },

    /**
     * Déplie (ou replie) le bilan d'une sortie : quels itinéraires balisés
     * elle a fait avancer, et de combien. Calculé à la demande — refaire le
     * matching pour chaque trace à chaque import coûterait cher pour une
     * information qu'on ne regarde qu'en cliquant.
     */
    async toggleOutingDetail(trackId) {
      if (get().outingDetail?.trackId === trackId) {
        set({ outingDetail: null })
        return
      }
      const { tracks, itineraries, customItineraries, toleranceMeters } = get()
      const track = tracks.find((t) => t.id === trackId)
      if (!track) return
      const sequence = ++outingSequence
      set({ outingDetail: { trackId, highlights: [], loading: true } })

      const { result, customResult } = await apparierReseauEtPersos({
        itineraries,
        customItineraries,
        ...assemblerPourLAppariement([track]),
        toleranceMeters,
        stepMeters: STEP_METERS,
        computedAt: new Date().toISOString(),
      })
      // Une autre sortie demandée, ou une autre zone ouverte : ce bilan
      // nomme des itinéraires qui ne sont plus à l'écran (#839).
      if (sequence !== outingSequence) return
      const etat = get()
      // Refermé entre-temps — une autre zone ouverte (#839, 16/12).
      if (etat.outingDetail?.trackId !== trackId) return
      const demandes = [...itineraries, ...customItineraries]
      const affiches = [...etat.itineraries, ...etat.customItineraries]
      if (!reponseEncoreValable(demandes, affiches)) {
        // La démonstration change de zone sans refermer le bilan (#839).
        set({ outingDetail: null })
        return
      }
      const resultats = [...result.results, ...(customResult?.results ?? [])]
      set({
        outingDetail: {
          trackId,
          highlights: outingHighlights(resultats, demandes),
          loading: false,
        },
      })
    },

    dismissCelebration() {
      set({ celebration: null })
    },

    ...trancheAffichage({ set, enregistrerReglage }),

    async rafraichirStockage() {
      set({ stockage: await etatDuStockage(apiDuNavigateur()) })
    },

    /*
      Chercher une commune par son nom (#454).

      Posée avant la zone, parce que `loadAutour` la referme : c'est
      `effacerLieux` qui invalide la réponse encore en vol, et l'écrire à la
      main dans la zone était le défaut.
    */
    ...recherche,

    /*
      La zone (issue #155, quatrième tranche).

      Elle vient en premier parce que le démarrage l'appelle : `init`
      redonne la dernière zone, et `mergeLocalBoucles` en fait partie.
    */
    ...trancheZone({
      set,
      etat: () => get(),
      baseOuverte,
      persistLastZone,
      oublierLaZoneEnCache,
      oublierLesLieux: recherche.effacerLieux,
      recompute,
      setItineraries,
      sortirDeLaDemonstration: () => sortirDeLaDemonstration(get),
    }),

    ...trancheImport({
      set,
      etat: () => get(),
      baseOuverte,
      recompute,
      sortirDeLaDemonstration: () => sortirDeLaDemonstration(get),
      /*
        La fiche se ferme si elle montre l'itinéraire qu'on supprime.

        Passé en dépendance nommée plutôt que lu depuis `get()` : la tranche
        n'a pas à savoir que la fiche détail existe. C'est ce qui a rendu le
        couplage visible en écrivant cette liste — l'import touche à bien des
        choses distinctes, et il fallait les nommer pour s'en apercevoir.
      */
      fermerLaFicheSi: (id) => {
        if (get().detailItineraryId === id) get().closeItineraryDetail()
      },
      identifiantsPerso,
      restaurer: (fichier) => restaurerEtDire(fichier, get),
      oublierLesReferences: (id) => oublierLesReferences(id, get(), baseOuverte),
    }),

    ...trancheDemonstration({
      set,
      lire: () => {
        const etat = get()
        return {
          demonstration: etat.demonstration,
          tracks: etat.tracks,
          zoneKey: etat.zoneKey,
        }
      },
      bouclesLocales: fetchLocalBoucles,
      baseOuverte,
      recalculer: recompute,
      maintenant: () => new Date().toISOString(),
    }),

    ...trancheSauvegarde({
      set,
      lire: () => {
        const etat = get()
        return {
          tracks: etat.tracks,
          customItineraries: etat.customItineraries,
          parcoursDeclares: etat.parcoursDeclares,
          toleranceMeters: etat.toleranceMeters,
          completionPct: etat.completionPct,
        }
      },
      signalerErreurImport: (message) => {
        set((state) => ({ importErrors: [...state.importErrors, message] }))
      },
      quitterLaDemonstration: () => sortirDeLaDemonstration(get),
      baseOuverte,
      identifiantsPerso,
      recalculer: recompute,
      telecharger: downloadBlob,
      maintenant: () => new Date().toISOString(),
    }),
    ...trancheFiche({
      set,
      etatFiche: () => get(),
      itineraireParId: (id) => {
        const { itineraries, customItineraries } = get()
        return (
          itineraries.find((i) => i.osmRelationId === id) ??
          customItineraries.find((i) => i.osmRelationId === id)
        )
      },
      poisEmportes: async (id) => {
        const base = await baseOuverte()
        return (await base?.lirePoisEmportes(id)) ?? null
      },
    }),

    ...trancheTrace({
      set,
      etatTrace: () => get(),
      itinerairesDuGraphe: () => ({
        balises: get().itineraries,
        perso: get().customItineraries,
      }),
      identifiantsPerso,
      ficheOuverte: () => get().detailItineraryId !== null,
      fermerLaFiche: () => {
        get().closeItineraryDetail()
      },
      async enregistrerLeTrace(itineraire) {
        await sortirDeLaDemonstration(get)
        const { db } = get()
        if (db) await db.saveCustomItinerary(itineraire)
        set((state) => ({
          customItineraries: [...state.customItineraries, itineraire],
          ...TRACE_VIDE,
          selectedItineraryId: itineraire.osmRelationId,
        }))
        await recompute()
      },
    }),

    toggleGeolocation() {
      if (get().geoWatching) {
        veille.arreter('carte')
        set({ geoWatching: false, userPosition: null, geoError: null })
        return
      }
      if (!veille.demarrer('carte')) {
        set({
          geoError: 'Votre navigateur ne fournit pas la localisation.',
        })
        return
      }
      set({ geoWatching: true, geoError: null })
    },

    ...sortie.actions,
  }

  /**
   * Ce que la carte fait d'une position reçue.
   *
   * La sortie en enregistre une copie de son côté (`enregistrementSlice`) ;
   * ici on ne s'occupe que du point bleu et du premier cadrage.
   */
  function positionPourLaCarte(position: GeolocationPosition): void {
    if (!get().geoWatching) return
    const next: UserPosition = {
      lon: position.coords.longitude,
      lat: position.coords.latitude,
      accuracy: position.coords.accuracy,
    }
    // On ne recentre qu'au premier point : recentrer à chaque relevé
    // arracherait la carte des mains de qui la déplace.
    const isFirstFix = get().userPosition === null
    set({ userPosition: next, geoError: null })
    if (isFirstFix) get().focusOn([next.lon, next.lat])
  }

  function erreurPourLaCarte(error: GeolocationPositionError): void {
    // La carte ne parle que si elle suivait : sinon l'alerte, que seule une
    // position reçue **par elle** efface, restait affichée pour rien (#913).
    if (get().geoWatching) set(carteApresErreur(error.code))
  }
})

/*
  Ré-export : `oublierReglagesTouches` vit désormais dans
  `reglagesPersistants.ts`, mais une trentaine d'appels de test l'importent
  d'ici. Déplacer la fonction *et* réécrire ses appelants dans le même lot
  aurait mêlé un découpage à une réécriture de tests — deux diffs qui se
  relisent mal ensemble.
*/
export { oublierReglagesTouches }
