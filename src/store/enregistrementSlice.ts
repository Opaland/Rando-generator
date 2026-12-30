import {
  abandonner as abandonnerEnregistrement,
  ajouterPoint,
  demarrer as demarrerEnregistrement,
  enregistreurVide,
  reprendre as reprendreEnregistrement,
  suspendre as suspendreEnregistrement,
  terminer as terminerEnregistrement,
  type Enregistrement,
} from '../core/recorder.ts'
import { reprendreApresInterruption } from '../core/reprise.ts'
import { versTrace } from '../core/sortieEnCours.ts'
import { erreurSansRetour, messagePendantLaSortie, sansSignalPerdu } from '../core/geolocation.ts'
import type { Track } from '../core/types.ts'
import type { SentiersDb } from '../db/database.ts'
import { creerFileDEcriture } from './fileDEcriture.ts'
import { MESSAGE_SORTIE_SANS_TRACE, direNonRangee, idDeSortie, rangerApresCoup, rangerLInterrompue, resteAExporter, retirerLAvis } from './sortieInterrompue.ts'
import { creerTampon } from './tamponDeSortie.ts'
import type { VeilleGeo } from './veilleGeo.ts'

/**
 * L'enregistrement d'une sortie, côté application (issue #152).
 *
 * Cette tranche vivait dans `appStore.ts`, qu'elle a fait passer de 2 110 à
 * 2 398 lignes en une nuit — l'issue #155 signalait déjà ce fichier comme
 * gênant. Elle en sort avec **des ports étroits** plutôt qu'avec le store
 * entier : elle ne sait rien des zones, des itinéraires ni de la carte, et
 * ce qu'elle demande à l'extérieur tient en cinq fonctions.
 *
 * Le gain n'est pas la taille du fichier. C'est que tout ce qui suit
 * s'éprouve **sans navigateur** : la file d'écriture, le compteur de points
 * déjà écrits, la reprise après un onglet tué, ce que devient la sortie
 * sur une erreur GPS. Chacune de ces mécaniques s'est cassée au moins une fois
 * cette nuit, et chacune n'était gardée que par un test e2e.
 */

/** Ce que la tranche pose dans le store. */
export interface EtatSortie {
  enregistrement: Enregistrement
  /**
   * Vrai quand la sortie a été retrouvée après une interruption, et pas
   * démarrée par un geste. L'écran le dit : reprendre en pause sans
   * expliquer pourquoi ressemblerait à un défaut.
   */
  sortieReprise: boolean
  sortieErreur: string | null
  /** Ce qu'est devenue la sortie d'avant, retrouvée trop tard (#1000). */
  sortieInterrompue: 'rangee' | 'non-ecrite' | 'illisible' | null
  /** Le disque refuse la sortie en cours, qui n'est plus qu'en mémoire (#1003). */
  disqueRefuse: boolean
}

export function etatSortieInitial(): EtatSortie {
  return {
    enregistrement: enregistreurVide(),
    sortieReprise: false,
    sortieErreur: null,
    sortieInterrompue: null,
    disqueRefuse: false,
  }
}

/**
 * Tout ce que la tranche demande au reste de l'application.
 *
 * Cinq fonctions, et pas le store : c'est ce qui permet de la dérouler
 * entière dans un test avec une base en mémoire et une veille factice.
 */
export interface PortsSortie {
  lire: () => EtatSortie
  poser: (partiel: Partial<EtatSortie>) => void
  /** `null` quand le stockage local est indisponible. */
  base: () => SentiersDb | null
  /**
   * Range la trace produite avec les autres, et relance l'appariement.
   * Rend `false` quand la trace n'a pas pu être écrite sur le disque : elle
   * n'existe alors qu'en mémoire, et le tampon est tout ce qui la garde.
   */
  rangerTrace: (trace: Track) => Promise<boolean>
  /** La démonstration s'efface au premier geste réel (issue #172). */
  quitterDemonstration: () => void
  veille: VeilleGeo
  /** Injectable pour les tests : `Date.now` par défaut. */
  maintenant?: () => number
}

export interface ActionsSortie {
  demarrerSortie: () => void
  suspendreSortie: () => void
  poursuivreSortie: () => void
  terminerSortie: () => Promise<void>
  abandonnerSortie: () => Promise<void>
}

export interface TrancheSortie {
  actions: ActionsSortie
  /** Branché sur la veille partagée par le store. */
  surPosition: (position: GeolocationPosition) => void
  surErreurGeo: (erreur: GeolocationPositionError) => void
  /** Avant d'ouvrir la base : personne n'a encore relu le tampon (#1000). */
  attendreLeTampon: () => void
  /** Retrouve une sortie que personne n'a terminée ; `null` sans stockage. */
  reprendreAuDemarrage: (base: SentiersDb | null) => Promise<void>
  /** Le démarrage a fini par écrire cette trace, refusée plus tôt (#1012). */
  traceRattrapee: (idTrace: string) => void
  /** Attend que les écritures en attente soient allées au disque. */
  ecrituresTerminees: () => Promise<void>
}

const MESSAGE_SANS_GEOLOCALISATION =
  'Votre navigateur ne fournit pas la localisation.'

export function creerTrancheSortie(ports: PortsSortie): TrancheSortie {
  const maintenant = ports.maintenant ?? (() => Date.now())

  const file = creerFileDEcriture()
  const { enfiler } = file
  /** Une sortie a démarré pendant que les écritures étaient retenues. */
  let demarreeAvantLecture = false
  /** Les traces que le disque a refusées, et le départ de leur sortie (#1012). */
  const refusees = new Map<string, number | null>()
  /** Une sortie attend sur le disque, que personne n'a pu relire (#1012). */
  let illisible = false

  const tampon = creerTampon({
    base: ports.base,
    enfiler,
    maintenant,
    // Posé au changement seulement : chaque point repeindrait sinon l'écran.
    dire: (refuse) => {
      const { disqueRefuse, enregistrement } = ports.lire()
      if (refuse === disqueRefuse || (refuse && enregistrement.etat === 'repos')) return
      ports.poser({ disqueRefuse: refuse })
    },
  })
  const auRepos = () => ports.lire().enregistrement.etat === 'repos'

  const actions: ActionsSortie = {
    /**
     * Démarrer une sortie.
     *
     * Le tampon est effacé d'abord : une nouvelle sortie remplace
     * l'ancienne, et laisser traîner un tampon à moitié écrit ferait
     * proposer une reprise pour une randonnée déjà rangée.
     */
    demarrerSortie() {
      if (ports.lire().enregistrement.etat !== 'repos') return
      if (!ports.veille.demarrer('sortie')) {
        ports.poser({ sortieErreur: MESSAGE_SANS_GEOLOCALISATION })
        return
      }
      // La démonstration s'efface au premier geste réel — c'est ce que fait
      // déjà l'import d'un fichier depuis l'issue #172, et démarrer une
      // sortie est plus réel encore : ça enregistre une position toutes les
      // quelques secondes. Sans cela, une vraie trace allait se ranger à
      // côté de trois sorties fictives, dans le même pourcentage.
      ports.quitterDemonstration()
      demarreeAvantLecture = file.retenue()
      const debut = demarrerEnregistrement(enregistreurVide(), maintenant())
      ports.poser({
        enregistrement: debut,
        sortieReprise: false,
        sortieErreur: null,
        disqueRefuse: false,
        sortieInterrompue: resteAExporter(ports.lire()) ?? (illisible ? 'illisible' : null),
      })
      illisible = false
      void tampon.vider()
      void tampon.ecrireEntete(debut)
    },

    suspendreSortie() {
      const suspendu = suspendreEnregistrement(
        ports.lire().enregistrement,
        maintenant(),
      )
      const sortieErreur = sansSignalPerdu(ports.lire().sortieErreur)
      ports.poser({ enregistrement: suspendu, sortieErreur })
      void tampon.ecrireEntete(suspendu)
    },

    poursuivreSortie() {
      const repris = reprendreEnregistrement(
        ports.lire().enregistrement,
        maintenant(),
      )
      if (repris.etat === 'enregistrement') {
        // Un suivi neuf : l'ancien a pu rester muet après une erreur (#913).
        ports.veille.relancer('sortie')
        // L'alerte annoncerait une panne que la reprise vient de lever (#560).
        ports.poser({ sortieErreur: null })
      }
      ports.poser({ enregistrement: repris, sortieReprise: false })
      void tampon.ecrireEntete(repris)
    },

    /**
     * Finir la sortie, et la ranger avec les autres.
     *
     * C'est le point de jonction : à partir d'ici, une sortie enregistrée
     * est une trace comme une autre — appariée, comptée, exportable — et
     * rien en aval n'a besoin de savoir d'où elle vient.
     */
    async terminerSortie() {
      const fini = terminerEnregistrement(
        ports.lire().enregistrement,
        maintenant(),
      )
      ports.veille.arreter('sortie')
      const trace = versTrace(fini, idDeSortie(fini))
      ports.poser({
        enregistrement: enregistreurVide(),
        sortieReprise: false,
        sortieErreur: null,
        disqueRefuse: false,
      })
      // Sans deux positions il n'y a rien à apparier. Mais la sortie quitte
      // l'écran : se taire laissait la chercher dans l'historique.
      if (!trace) {
        ports.poser({ sortieErreur: MESSAGE_SORTIE_SANS_TRACE })
        await tampon.vider()
        return
      }
      // Le tampon ne se vide qu'une fois la trace sur le disque : c'est lui
      // qui la garde jusque-là. L'inverse a perdu des sorties entières sur
      // un quota plein, sans un mot (#560).
      const avantLecture = file.retenue()
      const ecrite = await ports.rangerTrace(trace)
      if (!ecrite) {
        refusees.set(trace.id, fini.demarreA)
        if (avantLecture) {
          void enfiler(async () => {
            const issue = await rangerApresCoup(trace, ports)
            if (issue !== 'refusee') refusees.delete(trace.id)
            if (issue === 'videe') tampon.contient(0, null)
          })
        } else if (ports.base()) {
          // Une promesse de reprise se vérifie avant de s'écrire (#1003).
          const gardee = await tampon.garder(fini, auRepos)
          direNonRangee(gardee, ports)
        }
        return
      }
      // Le rangement attend l'appariement. Une sortie démarrée entre-temps a
      // déjà effacé ce tampon et écrit le sien : ne pas l'emporter avec.
      await tampon.vider(auRepos)
    },

    async abandonnerSortie() {
      ports.veille.arreter('sortie')
      ports.poser({
        enregistrement: abandonnerEnregistrement(ports.lire().enregistrement),
        sortieReprise: false,
        sortieErreur: null,
        disqueRefuse: false,
      })
      await tampon.vider()
    },
  }

  return {
    actions,

    attendreLeTampon: file.retenir,

    surPosition(position) {
      const enCours = ports.lire().enregistrement
      // Pas de garde sur l'état ici : `ajouterPoint` refuse déjà tout ce
      // qui n'arrive pas pendant l'enregistrement — en pause comme au
      // repos — et rend l'objet inchangé. Un second garde à cet endroit
      // n'a pas survécu à la mutation : le remplacer par n'importe quoi
      // ne changeait aucun résultat. Une règle, un endroit (CLAUDE.md §4).
      const suivant = ajouterPoint(enCours, {
        lon: position.coords.longitude,
        lat: position.coords.latitude,
        instant: position.timestamp,
        precisionMetres: position.coords.accuracy,
        altitude: position.coords.altitude,
      })
      if (suivant === enCours) return
      const sortieErreur = sansSignalPerdu(ports.lire().sortieErreur)
      ports.poser({ enregistrement: suivant, sortieErreur })
      void tampon.ecrirePoints(suivant)
    },

    surErreurGeo(erreur) {
      // Un signal qui manque reviendra par le même suivi : la sortie continue
      // et le dit (#913). Seul le refus la met en pause — rien n'est jeté.
      const enCours = ports.lire().enregistrement
      if (enCours.etat !== 'enregistrement') return
      const sortieErreur = messagePendantLaSortie(erreur.code)
      if (!erreurSansRetour(erreur.code)) {
        ports.poser({ sortieErreur })
        return
      }
      const suspendu = suspendreEnregistrement(enCours, maintenant())
      ports.poser({ enregistrement: suspendu, sortieErreur })
      void tampon.ecrireEntete(suspendu)
    },

    /**
     * Une sortie qu'on n'a jamais terminée attend en base. On la retrouve
     * **en pause** : l'onglet a pu mourir il y a trois heures, et personne
     * ne sait ce qui s'est passé pendant ce temps (`core/reprise.ts`
     * explique pourquoi ce choix-là).
     *
     * Elle ne s'impose qu'à un enregistreur au repos : si la personne a déjà
     * démarré une sortie pendant que la base s'ouvrait, c'est la sienne qui
     * compte. L'interrompue n'est pas jetée pour autant : elle est rangée.
     */
    async reprendreAuDemarrage(base) {
      let attendue = false
      try {
        const tete = await base?.lireEntete()
        if (!base || !tete) return
        attendue = tete.demarreA !== null
        const repris = reprendreApresInterruption(
          tete,
          await base.lirePointsEnregistres(),
        )
        if (!repris) return
        if (demarreeAvantLecture) {
          const refusee = await rangerLInterrompue(repris, ports, maintenant())
          if (refusee !== null) refusees.set(refusee, repris.demarreA)
          return
        }
        if (ports.lire().enregistrement.etat !== 'repos') return
        // Ce qui a été relu est exactement ce qui est sur le disque.
        tampon.contient(repris.points.length, repris.demarreA)
        ports.poser({ enregistrement: repris, sortieReprise: true })
        file.relacher()
        await tampon.ecrireEntete(repris)
      } catch {
        // Un tampon illisible ne doit pas empêcher l'application d'ouvrir.
        // Celle qui démarre l'efface, et le dit (#1012). Sans en-tête lisible,
        // des points restés là disent qu'il y en avait une.
        attendue ||= (await base?.compterPointsEnregistres().catch(() => 0) ?? 0) > 0
        if (attendue && demarreeAvantLecture) {
          ports.poser({ sortieInterrompue: 'illisible' })
        } else illisible = attendue
      } finally {
        file.relacher()
        demarreeAvantLecture = false
      }
    },

    traceRattrapee(idTrace) {
      const depart = refusees.get(idTrace) ?? null
      if (!refusees.delete(idTrace)) return
      // Une autre n'est encore qu'en mémoire : le conseil de l'exporter vaut.
      if (refusees.size === 0) retirerLAvis(ports)
      // Rangée, elle ne doit pas être reproposée — mais elle seule.
      void tampon.vider(() => auRepos() && depart !== null && tampon.tient(depart))
    },

    ecrituresTerminees: file.terminees,
  }
}
