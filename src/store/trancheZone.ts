/**
 * La zone : ce que la carte montre, et comment on y arrive (issue #155).
 *
 * Quatrième tranche, et la plus grosse. Elle porte les trois chemins qui
 * mènent à une zone — la liste, une ref, un rayon autour d'un lieu —, leur
 * cache, leurs points d'intérêt, et rien d'autre.
 *
 * ## Ce qu'elle ne porte plus
 *
 * **La recherche de lieu est partie** dans `rechercheDeLieu.ts` (#454) :
 * elle interroge un géocodeur, possède ses propres champs et son propre
 * compteur de course, et ne partageait avec la zone que le fait d'être
 * arrivée en même temps. `loadAutour` la referme par une dépendance nommée,
 * `oublierLesLieux`, plutôt qu'en écrivant ses champs à la main — c'est
 * cette écriture à la main qui laissait la liste des propositions se rouvrir
 * toute seule.
 *
 * ## Ce que cette tranche n'est pas
 *
 * Une séparation d'état. Elle lit et écrit des champs du store comme les
 * trois précédentes. Ce qui la rend utile, c'est que ses dépendances sont
 * **listées une à une** plutôt que masquées derrière « le store » : le
 * couplage devient visible quand il grandit, au lieu de se cacher.
 *
 * ## Le numéro de séquence, et pourquoi il vit ici
 *
 * `zoneLoadSequence` est un compteur de closure, pas un champ d'état : il ne
 * se peint jamais, et le mettre dans le store ferait repeindre
 * l'application à chaque étape d'un chargement.
 *
 * Il porte une leçon datée, gardée mot pour mot dans `loadFromOverpass` :
 * **il se prend avant tout `await`, sans exception.**
 */

import { aUnExtrait, copieOuExtrait } from './extraitServi.ts'
import {
  buildAroundQuery,
  buildRefQuery,
  buildZoneQuery,
  fetchOverpass,
  OverpassError,
  parseOverpassResponse,
  relationsPerdues,
  RAYON_AUTOUR_METERS,
  ZONES,
  libelleDeZone,
} from '../core/overpass.ts'
import { messageDeZone, messageDeRepliSurCache } from '../core/messageDeZone.ts'
import {
  cleAutour,
  libelleAutour,
  rayonSuivant,
  rejouerAutour,
} from '../core/rechercheAutour.ts'
import type { Lieu } from '../core/geocode.ts'
import { fetchPois } from '../core/poi.ts'
import { reponseTronquee } from '../core/poisDeZone.ts'
import { itineraryCoords } from '../core/mapdata.ts'
import { sourcesLocalesPour } from './sourcesLocales.ts'
import { abandonnerLeReseauDe, chargerReseauDeFond, demanderReseauDeFond } from './reseauDeFond.ts'
import {
  zoneUtilisable,
  SCHEMA_ZONE,
  DbError,
  type SentiersDb,
} from '../db/database.ts'
import type { Itinerary, PointOfInterest } from '../core/types.ts'

/** Où en est un chargement de zone, pour l'annoncer plutôt que le taire. */
type ZoneLoadStage = 'extrait' | 'requesting' | 'retrying' | 'processing' | null

/** Ce que la zone ajoute à l'état du store. */
interface EtatZone {
  zoneKey: string | null
  zoneLabel: string | null
  zoneError: string | null
  zoneLoading: boolean
  zoneDemandee: string | null
  zoneLoadStage: ZoneLoadStage
  zoneLoadBytes: number
  zoneLoadTotal: number | null
  poisZone: PointOfInterest[]
  poisZoneLoading: boolean
  poisZoneTronque: boolean
}

/** Les champs du store que la tranche lit sans les posséder. */
interface EtatLuAilleurs {
  db: SentiersDb | null
  itineraries: Itinerary[]
  demonstration: boolean
}

interface ActionsZone {
  loadZone: (zoneId: string, options?: { force?: boolean }) => Promise<void>
  loadRef: (ref: string, options?: { force?: boolean }) => Promise<void>
  loadAutour: (lieu: Lieu, options?: { force?: boolean; rayon?: number }) => Promise<void>
  chargerPoisDeLaZone: () => Promise<void>
  cancelZoneLoad: () => void
  rafraichirZone: () => Promise<void>
  /**
   * Exposée parce que le démarrage la rappelle sur la dernière zone
   * restaurée, et non parce qu'un test s'en sert — la nuance compte
   * (CLAUDE.md §4bis).
   */
  mergeLocalBoucles: (zoneKey: string) => Promise<void>
}

export interface DependancesZone {
  set: (
    partiel:
      | Partial<EtatZone & EtatLuAilleurs>
      | ((
          etat: EtatZone & EtatLuAilleurs,
        ) => Partial<EtatZone & EtatLuAilleurs>),
  ) => void
  etat: () => EtatZone & EtatLuAilleurs
  /** La base une fois ouverte, ou `null` si elle ne s'ouvrira pas. */
  baseOuverte: () => Promise<SentiersDb | null>
  /** Retient la zone affichée, pour la rouvrir au prochain démarrage. */
  persistLastZone: (zoneKey: string) => Promise<void>
  /**
   * Jette la ligne en cache d'une zone, une fois qu'un rechargement forcé a
   * obtenu sa réponse et avant de l'écrire — jamais avant, sans quoi un
   * échec réseau détruisait la copie hors ligne (#548). Les trois chemins
   * forcés la recopiaient, et
   * deux la recopiaient mal — sur un `db` qui vaut `null` pendant
   * l'ouverture (#437 ; `tests/unit/oubliDuCacheDeZone.test.ts` garde l'accord).
   */
  oublierLaZoneEnCache: (zoneKey: string) => Promise<void>
  /**
   * Referme la recherche de lieu, et invalide ce qui est encore en vol.
   *
   * Passée en dépendance nommée plutôt qu'écrite ici : `loadAutour` vidait
   * les quatre champs à la main sans faire avancer le compteur de la
   * recherche, et la liste des propositions se rouvrait toute seule
   * par-dessus la zone demandée (#454).
   */
  oublierLesLieux: () => void
  /** Recalcule la complétion après un changement d'itinéraires. */
  recompute: () => Promise<void>
  /** Pose les itinéraires d'une zone et remet ce qui en dépend à zéro. */
  setItineraries: (
    zoneKey: string,
    zoneLabel: string,
    itineraries: Itinerary[],
    fetchedAt: string,
  ) => void
  /**
   * Sort de la démonstration avant de charger une vraie zone.
   *
   * L'entonnoir vit dans `loadFromOverpass` plutôt qu'en trois exemplaires :
   * sans lui, charger une zone pendant une démonstration laissait trois
   * sorties fictives sur des itinéraires réels.
   */
  sortirDeLaDemonstration: () => Promise<void>
}

export function trancheZone(deps: DependancesZone): ActionsZone {
  /*
    Un compteur de closure, jamais un champ d'état : il ne se peint pas, et
    le mettre dans le store ferait repeindre l'application à chaque étape
    d'un chargement de zone.
  */
  let zoneLoadSequence = 0

  async function loadFromOverpass(
    zoneKey: string,
    zoneLabel: string,
    query: string,
    force: boolean,
    differerSiVide = false,
    extraitLu: () => void = () => undefined,
  ): Promise<number | null> {
    // Rend le nombre trouvé, `null` si annulé ou en panne sans copie (#591).
    // `differerSiVide` : vide, la zone qu'on va remplacer n'est ni affichée
    // ni enregistrée, et le témoin reste allumé.
    // Le numéro de séquence se prend AVANT tout `await`, sans exception.
    //
    // Ma première version sortait de la démonstration d'abord : un `await`
    // s'intercalait donc entre le clic et la prise du numéro, et deux
    // chargements lancés coup sur coup pouvaient franchir cette frontière
    // avant qu'aucun n'ait réservé le sien. Un test de recherche de ville a
    // échoué une fois sur la suite complète, et c'était la vraie cause —
    // pas une instabilité.
    const sequence = ++zoneLoadSequence
    // Entonnoir unique des trois chemins de zone (loadZone, loadRef,
    // loadAutour) : la garde vit ici plutôt qu'en trois exemplaires.
    //
    // Sans elle, charger une vraie zone pendant une démonstration laissait
    // les trois sorties fictives dans la liste, sur des itinéraires réels,
    // sous un bandeau annonçant toujours une démonstration. C'était le
    // cinquième chemin de contamination — après ceux que la revue du sprint
    // 2 avait fermés, et que sa PR déclarait exhaustifs.
    await deps.sortirDeLaDemonstration()
    // Si l'utilisateur a annulé (ou relancé un autre chargement) entre-temps,
    // ce chargement ne doit plus toucher l'UI — mais on le laisse quand même
    // se terminer normalement : parsing et cache restent utiles en arrière-plan.
    const isCurrent = () => sequence === zoneLoadSequence
    deps.set({
      zoneLoading: true,
      zoneError: null,
      zoneLoadStage: !force && aUnExtrait(zoneKey) ? 'extrait' : 'requesting',
      zoneLoadBytes: 0,
    })
    // Rend `false` quand on est parti : l'extrait s'arrête, Overpass continue.
    const montrerLesOctets = (octets: number, total: number | null = null) => {
      if (isCurrent()) deps.set({ zoneLoadBytes: octets, zoneLoadTotal: total })
      return isCurrent()
    }
    const attente = { relance: false }
    const differer = (n: number) => (attente.relance = differerSiVide && n === 0)
    try {
      // Relu à chaque usage, jamais figé : au démarrage, la base s'ouvre
      // pendant que l'utilisateur clique une zone. Un `db` capturé à l'entrée
      // valait encore null au retour d'Overpass, deux minutes plus tard — la
      // zone n'était donc jamais mise en cache, et la visite suivante
      // repartait pour une interrogation complète.
      let cached
      try {
        const db = deps.etat().db
        cached = db ? await db.getZone(zoneKey) : undefined
      } catch {
        cached = undefined
      }
      if (!isCurrent()) return null
      const now = new Date().toISOString()
      // « Actualiser » va toujours à la source (#915).
      if (!force) {
        cached = await copieOuExtrait(zoneKey, cached, now, deps.baseOuverte, montrerLesOctets)
        if (!isCurrent()) return null
      }
      extraitLu()
      if (cached && !force && zoneUtilisable(cached, now)) {
        if (differer(cached.itineraries.length)) return 0
        deps.setItineraries(
          zoneKey,
          libelleDeZone(zoneKey, cached.label),
          cached.itineraries,
          cached.fetchedAt,
        )
        // Ce que la zone a de travers se dit à **chaque** affichage, pas
        // seulement le jour où on l'a interrogée (#404). Une zone tient
        // trente jours : sans cette ligne, l'avertissement le plus coûteux
        // des trois — « vos pourcentages sont surestimés » — était tu
        // pendant tout ce temps.
        const message = messageDeZone({
          zoneKey,
          itineraires: cached.itineraries.length,
          partielle: cached.partielle,
          perdues: cached.perdues,
        })
        if (message !== null) deps.set({ zoneError: message })
        await deps.persistLastZone(zoneKey)
        await deps.recompute()
        return cached.itineraries.length
      }

      try {
        const data = await fetchOverpass(query, {
          onAttempt: (mirrorIndex) => {
            if (isCurrent()) {
              deps.set({
                zoneLoadStage: mirrorIndex === 0 ? 'requesting' : 'retrying',
                // Un second miroir repart de zéro : garder le compteur du
                // premier laisserait croire à une progression qui n'existe plus.
                zoneLoadBytes: 0,
              })
            }
          },
          onProgress: montrerLesOctets,
        })
        if (!isCurrent()) return null
        deps.set({ zoneLoadStage: 'processing' })
        const itineraries = parseOverpassResponse(data, now)
        /*
          Les deux faits se lisent sur la **réponse**, pas sur ce qu'on en
          garde : ils se calculent donc ici, avant l'écriture, et non à la
          relecture où la réponse n'existe plus (#404).

          `relationsPerdues` ne compte que ce qui est réellement absent —
          une super-relation dont une fille est là ne perd rien, et prévenir
          alors serait le faux positif qui apprend à ignorer l'alerte
          suivante.
        */
        const partielle = data.remark !== undefined
        const perdues = relationsPerdues(data, itineraries).length
        // Oublier après la réponse, jamais avant : hors réseau, l'effacement
        // préalable détruisait la copie hors ligne (#548 ; voir oubliDeZone.ts).
        if (force) await deps.oublierLaZoneEnCache(zoneKey)
        const db = await deps.baseOuverte()
        if (db) {
          try {
            await db.saveZone({
              zoneKey,
              label: zoneLabel,
              itineraries,
              fetchedAt: now,
              schema: SCHEMA_ZONE,
              partielle,
              perdues,
            })
          } catch {
            // Quota de stockage dépassé (grosses zones) : on continue en
            // mémoire, le cache sera simplement absent au prochain démarrage.
          }
        }
        if (!isCurrent()) return null
        if (differer(itineraries.length)) return 0
        // Enregistrée avant d'être affichée : si la zone est à l'écran, elle
        // sera restaurée au prochain démarrage. Dans l'autre ordre, recharger
        // la page dans la seconde qui suit interrompait l'écriture, et la
        // zone repartait pour une interrogation complète.
        await deps.persistLastZone(zoneKey)
        deps.setItineraries(zoneKey, zoneLabel, itineraries, now)
        const message = messageDeZone({
          zoneKey,
          itineraires: itineraries.length,
          partielle,
          perdues,
        })
        if (message !== null) deps.set({ zoneError: message })
        await deps.recompute()
        return itineraries.length
      } catch (error) {
        if (!isCurrent()) return null
        // Miroirs injoignables : on retombe sur le cache même périmé.
        if (cached) {
          deps.setItineraries(
            zoneKey,
            libelleDeZone(zoneKey, cached.label),
            cached.itineraries,
            cached.fetchedAt,
          )
          // Le troisième chemin de #404, oublié par sa propre PR — qui
          // déclarait pourtant en avoir couvert « les deux ». La composition
          // du message (pourquoi le vide est écarté, pourquoi pas « Les
          // serveurs … ») vit maintenant dans `messageDeRepliSurCache`
          // (`core/messageDeZone.ts`), sortie d'ici au sprint 8 (#539).
          deps.set({
            zoneError: messageDeRepliSurCache({
              itineraires: cached.itineraries.length,
              partielle: cached.partielle,
              perdues: cached.perdues,
            }),
          })
          await deps.persistLastZone(zoneKey)
          await deps.recompute()
          return null
        }
        const message =
          error instanceof OverpassError || error instanceof DbError
            ? error.message
            : 'Le chargement des tracés a échoué. Vérifiez votre connexion puis réessayez.'
        deps.set({ zoneError: message })
      }
    } finally {
      extraitLu() // aussi quand on est parti avant : sans effet la seconde fois
      // Quoi qu'il arrive, l'interface ne reste jamais bloquée en chargement —
      // sauf si un chargement plus récent (ou une annulation) a pris le relais.
      if (isCurrent() && !attente.relance && deps.etat().zoneLoading) {
        deps.set({ zoneLoading: false, zoneLoadStage: null, zoneLoadBytes: 0 })
      }
    }
    return null
  }

  /**
   * Ajoute une source d'itinéraires embarquée aux itinéraires de la zone
   * affichée (fusion en mémoire uniquement — jamais écrite dans le cache
   * Overpass, qui reste une copie pure d'OSM). Sans effet si la zone a
   * changé entre temps ou si l'asset est indisponible.
   *
   * Nommée une fois, appelée pour chaque source (boucles de Lyon, GR Nord) :
   * la recopier serait le mode d'échec que CLAUDE.md §4 nomme — deux copies
   * qui divergent sans que rien ne le dise.
   */
  async function fusionnerItinerairesSupplementaires(
    zoneKey: string,
    fetchSupplement: () => Promise<Itinerary[]>,
  ): Promise<void> {
    const supplement = await fetchSupplement()
    if (supplement.length === 0 || deps.etat().zoneKey !== zoneKey) return
    const known = new Set(deps.etat().itineraries.map((i) => i.osmRelationId))
    const fresh = supplement.filter((i) => !known.has(i.osmRelationId))
    if (fresh.length === 0) return
    deps.set((state) => ({ itineraries: [...state.itineraries, ...fresh] }))
    await deps.recompute()
  }

  /**
   * Ajoute les sources d'itinéraires open data embarquées qui couvrent cette
   * zone (`sourcesLocales.ts` — boucles de la Métropole de Lyon, GR Nord de
   * Province Nord). Le nom date d'avant le GR Nord ; le garder évite de
   * toucher `appStore.ts` et la suite de tests qui l'appellent déjà ainsi.
   */
  async function mergeLocalBoucles(zoneKey: string): Promise<void> {
    for (const fetchSupplement of sourcesLocalesPour(zoneKey)) {
      await fusionnerItinerairesSupplementaires(zoneKey, fetchSupplement)
    }
  }

  const actions: ActionsZone = {
    async loadZone(zoneId, options = {}) {
      const zone = ZONES.find((z) => z.id === zoneId)
      if (!zone) return
      // Après l'extrait (#1111), mais sans attendre Overpass (#700, #717).
      let extraitLu = () => {}
      const extrait = new Promise<void>((lu) => (extraitLu = lu))
      const demande = demanderReseauDeFond(zoneId, extrait)
      // La carte s'y rend sans attendre Overpass (#774). Pas pour un simple
      // rafraîchissement de la zone affichée.
      if (zoneId !== deps.etat().zoneKey) deps.set({ zoneDemandee: zoneId })
      const force = options.force ?? false
      await loadFromOverpass(zoneId, zone.label, buildZoneQuery(zoneId), force, false, extraitLu)
      // Pas si un chargement plus récent est en route : sa demande est la sienne.
      if (!deps.etat().zoneLoading) deps.set({ zoneDemandee: null })
      void abandonnerLeReseauDe(demande, deps.etat().zoneKey)
      await mergeLocalBoucles(zoneId)
    },

    /**
     * Charge en **une** requête les points d'intérêt de la zone entière
     * (issue #156), pour que la liste puisse dire où se trouve l'eau.
     *
     * À la demande, jamais automatiquement. C'est une interrogation
     * d'Overpass de plus, et #283 a montré ce que coûte une requête que
     * personne n'a demandée : quand elle échoue, c'est l'application qui
     * paraît fautive.
     *
     * Une requête pour toute la zone plutôt qu'une par itinéraire : la
     * seconde forme ferait des centaines d'appels, et se ferait couper par
     * le serveur bien avant la fin.
     */
    async chargerPoisDeLaZone() {
      const { itineraries, poisZoneLoading } = deps.etat()
      if (poisZoneLoading || itineraries.length === 0) return
      deps.set({ poisZoneLoading: true })
      // Tout changement de zone pose un tableau neuf (`poisDeZoneVides`).
      const pointsAvant = deps.etat().poisZone
      const encoreLaMeme = () => deps.etat().poisZone === pointsAvant
      try {
        const coords = itineraries.flatMap((itin) => itineraryCoords(itin))
        const pois = await fetchPois(coords)
        if (!encoreLaMeme()) return // zone changée (#837) : plus rien à elle
        deps.set({
          poisZone: pois,
          poisZoneTronque: reponseTronquee(pois),
          poisZoneLoading: false,
        })
      } catch {
        // Un POI est un bonus, jamais bloquant : en cas d'échec on rend la
        // main sans rien afficher de plus. `fetchPois` ne lève déjà pas,
        // mais le `catch` garde le drapeau de chargement d'être laissé à
        // `true` si un jour elle changeait d'avis.
        if (encoreLaMeme()) deps.set({ poisZoneLoading: false })
      }
    },

    async loadRef(ref, options = {}) {
      const trimmed = ref.trim()
      if (!trimmed) return
      const force = options.force ?? false
      const zoneKey = `ref:${trimmed.toUpperCase()}`
      await loadFromOverpass(zoneKey, trimmed, buildRefQuery(trimmed), force)
    },

    cancelZoneLoad() {
      // Invalide le chargement en cours : sa promesse continue en arrière-plan
      // (le cache en profitera si elle aboutit) mais ne touchera plus l'UI.
      zoneLoadSequence += 1
      deps.set({ zoneLoading: false, zoneLoadStage: null, zoneLoadBytes: 0, zoneDemandee: null })
      void chargerReseauDeFond(deps.etat().zoneKey) // revient à la zone affichée (#700)
    },

    async loadAutour(lieu, options = {}) {
      const { rayon = RAYON_AUTOUR_METERS, force = false } = options
      deps.oublierLesLieux()
      const trouves = await loadFromOverpass(
        cleAutour(lieu.center, rayon),
        libelleAutour(lieu.label, rayon),
        buildAroundQuery(lieu.center, rayon),
        force,
        rayonSuivant(rayon, 0) !== null,
      )
      const suivant = rayonSuivant(rayon, trouves)
      if (suivant !== null) await actions.loadAutour(lieu, { force, rayon: suivant })
    },
    async rafraichirZone() {
      const { zoneKey, zoneLabel } = deps.etat()
      if (!zoneKey) return
      // Une démonstration n'a pas de source à rafraîchir : elle se rejoue
      // ou se quitte, elle ne se recharge pas.
      if (deps.etat().demonstration) return
      if (zoneKey.startsWith('ref:')) {
        if (zoneLabel) await actions.loadRef(zoneLabel, { force: true })
        return
      }
      // La clé porte centre et rayon : rejouable sans le lieu d'origine.
      if (zoneKey.startsWith('autour:')) {
        const autour = rejouerAutour(zoneKey, zoneLabel)
        if (autour) await actions.loadAutour(autour.lieu, { force: true, rayon: autour.rayon })
        return
      }
      await actions.loadZone(zoneKey, { force: true })
    },

    mergeLocalBoucles,
  }
  return actions
}
