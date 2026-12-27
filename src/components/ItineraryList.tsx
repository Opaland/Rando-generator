import { useMemo } from 'react'
import { useAppStore } from '../store/appStore.ts'
import {
  ALL_FILTERS,
  CHAMPS_DU_PILOTE,
  CHAMPS_LIBRES,
  CHAMPS_PILOTES,
  DENIVELES,
  DUREES,
  LONGUEURS,
  PROXIMITES,
  TOUTES_LONGUEURS,
  itineraryFacts,
  matchesFilters,
  type DiscoveryFilters,
} from '../core/discovery.ts'
import { DiscoveryFiltersPanel } from './DiscoveryFiltersPanel.tsx'
import { assessItinerary, hasGaps } from '../core/dataQuality.ts'
import {
  avancementDuParcours,
  grouperLesTroncons,
  texteDesParcours,
} from '../core/parcoursEnTroncons.ts'
import type { Itinerary, LonLat, Network } from '../core/types.ts'
import { displayName, nomComplet } from '../lib/format.ts'
import { LigneDItineraire } from './LigneDItineraire.tsx'
import { ParcoursDansLaListe } from './ParcoursDansLaListe.tsx'
import { NETWORK_BADGES, NETWORK_LABELS } from '../lib/networkDisplay.ts'
import { detoursParItineraire, type DetoursPoi } from '../core/poisDeZone.ts'
import { lireIntention } from '../core/intention.ts'
import { RESEAUX_FILTRABLES } from '../core/reseaux.ts'
import { comptesMasques } from '../core/lisibilite.ts'
import { useReseauxVisibles } from '../store/reseauxVisibles.ts'
import {
  poserFiltre,
  useFiltresDeSortie,
  type SortKey,
} from '../store/filtresDeSortie.ts'
import { pourChercher } from '../core/texte.ts'
import styles from './ItineraryList.module.css'

/*
  Les filtres vivent dans un store et non dans des `useState` : en
  disposition compacte, la liste est démontée hors de son onglet, et un
  aller-retour par la carte les remettait à zéro (#761).
*/
const setQuery = poserFiltre('query')
const setSortKey = poserFiltre('sortKey')
const setLongueurIndex = poserFiltre('longueurIndex')
const setDureeIndex = poserFiltre('dureeIndex')
const setDeniveleIndex = poserFiltre('deniveleIndex')
const setProximiteIndex = poserFiltre('proximiteIndex')
const setShape = poserFiltre('shape')
const setSol = poserFiltre('sol')
const setDetourEau = poserFiltre('detourEau')
const setDepuisQuestion = poserFiltre('depuisQuestion')
const setQuestion = poserFiltre('question')
const setIncompris = poserFiltre('incompris')
const setCompris = poserFiltre('compris')


type ChampPilote = (typeof CHAMPS_PILOTES)[number]

export function ItineraryList() {
  const itineraries = useAppStore((s) => s.itineraries)
  const poisZone = useAppStore((s) => s.poisZone)
  const poisZoneLoading = useAppStore((s) => s.poisZoneLoading)
  const poisZoneTronque = useAppStore((s) => s.poisZoneTronque)
  const chargerPoisDeLaZone = useAppStore((s) => s.chargerPoisDeLaZone)
  const matching = useAppStore((s) => s.matching)
  const parcoursDeclares = useAppStore((s) => s.parcoursDeclares)
  const coches = useMemo(
    () => new Set(parcoursDeclares.map((d) => d.itineraryId)),
    [parcoursDeclares],
  )
  const selectedItineraryId = useAppStore((s) => s.selectedItineraryId)
  const selectItinerary = useAppStore((s) => s.selectItinerary)
  const seuilBoucle = useAppStore((s) => s.completionPct)
  const userPosition = useAppStore((s) => s.userPosition)

  const {
    query,
    sortKey,
    longueurIndex,
    dureeIndex,
    deniveleIndex,
    proximiteIndex,
    shape,
    sol,
    detourEau,
    depuisQuestion,
    question,
    incompris,
    compris,
  } = useFiltresDeSortie()
  /*
    Les réseaux montrés viennent du store et non d'un `useState` : la carte
    lit le même état, et une ligne rendue à la liste sans l'être à la carte
    serait un itinéraire cliquable dont le tracé n'apparaît nulle part
    (#322).
  */
  const reseauxVisibles = useReseauxVisibles((s) => s.reseauxVisibles)
  const basculerReseau = useReseauxVisibles((s) => s.basculerReseau)
  const afficherTousLesReseaux = useReseauxVisibles(
    (s) => s.afficherTousLesReseaux,
  )
  const networks = useMemo(
    () => new Set<Network>(reseauxVisibles),
    [reseauxVisibles],
  )
  const lancerLaQuestion = (texte: string) => {
    const lue = lireIntention(texte)
    if (lue.compris.length === 0) {
      setDepuisQuestion(null)
      setIncompris(lue.incompris)
      setCompris([])
      return
    }
    /*
      `shape` et `sol` ont des options exactes dans leurs listes : la
      question les y pose directement. Les cinq autres sont des nombres
      libres, qu'aucun palier ne représente forcément.

      Une boucle sur la table plutôt que cinq `else if` recopiés : ils
      disaient la même chose cinq fois, et le cinquième était de toute façon
      inatteignable pour le vérificateur de types. `lue.filtres` part de
      `ALL_FILTERS`, tout à `null` — seul ce qu'une règle a posé en sort.
    */
    setShape(lue.filtres.shape)
    setSol(lue.filtres.sol)
    const pose: Partial<DiscoveryFilters> = {}
    for (const clef of CHAMPS_LIBRES) {
      const valeur = lue.filtres[clef]
      if (valeur !== null) pose[clef] = valeur
    }
    setDepuisQuestion(Object.keys(pose).length > 0 ? pose : null)
    setIncompris(lue.incompris)
    setCompris(lue.compris)
  }

  /**
   * Rendre la main sur un champ que la question tenait.
   *
   * Les deux bornes de longueur partent ensemble : une question qui a posé
   * « entre 8 et 12 km » ne laisse pas un minimum orphelin quand on choisit
   * un palier à la main.
   *
   * On reconstruit l'objet à partir des clés qu'on garde, plutôt que de
   * poser `undefined` : `exactOptionalPropertyTypes` refuse la seconde
   * façon, et il a raison — « absent » et « présent et indéfini » ne sont
   * pas la même chose quand on étale l'objet sur les filtres.
   */
  const reprendreLaMain = (champ: ChampPilote) => {
    setDepuisQuestion((avant) => {
      if (!avant) return avant
      const gardees = CHAMPS_PILOTES.filter((c) => c !== champ).flatMap(
        (c) => CHAMPS_DU_PILOTE[c],
      )
      const apres: Partial<DiscoveryFilters> = {}
      for (const clef of gardees) {
        const valeur = avant[clef]
        if (valeur !== undefined) apres[clef] = valeur
      }
      return Object.keys(apres).length > 0 ? apres : null
    })
  }

  const resultById = useMemo(
    () => new Map((matching?.results ?? []).map((r) => [r.itineraryId, r])),
    [matching],
  )

  /**
   * Le détour du POI le plus proche, par itinéraire.
   *
   * Vide tant que personne n'a demandé les POI de la zone : la recherche
   * coûte une requête Overpass, et rien ne la déclenche tout seul.
   */
  const detoursById = useMemo(() => {
    if (poisZone.length === 0) return new Map<number, DetoursPoi>()
    const detours = detoursParItineraire(itineraries, poisZone)
    return new Map(
      itineraries.map((itin, i) => [
        itin.osmRelationId,
        detours[i] ?? { water: null, shelter: null, viewpoint: null },
      ]),
    )
  }, [itineraries, poisZone])

  const filters = useMemo<DiscoveryFilters>(() => {
    const plage = LONGUEURS[longueurIndex] ?? TOUTES_LONGUEURS
    return {
      ...ALL_FILTERS,
      minKm: plage.minKm,
      maxKm: plage.maxKm,
      maxMinutes: DUREES[dureeIndex]?.minutes ?? null,
      maxGain: DENIVELES[deniveleIndex]?.gain ?? null,
      maxAwayKm: PROXIMITES[proximiteIndex]?.km ?? null,
      shape,
      sol,
      // Ce que la question a posé l'emporte sur le palier, et seulement sur
      // les champs qu'elle a posés : elle n'efface rien d'autre.
      ...depuisQuestion,
    }
  }, [
    longueurIndex,
    dureeIndex,
    deniveleIndex,
    proximiteIndex,
    shape,
    sol,
    depuisQuestion,
  ])

  /*
    Ce que le filtre de réseau retire, par réseau.

    Compté sur **tous** les itinéraires chargés, et pas sur les lignes
    affichées : les autres filtres — longueur, durée, sol — en écartent
    d'autres, et les mêler ferait dire à la phrase « 12 GR masqués » ce
    qu'elle ne veut pas dire. Elle ne parle que du filtre de réseau, et c'est
    ce que son texte annonce.
  */
  const masques = useMemo(
    () => comptesMasques(itineraries, networks),
    [itineraries, networks],
  )

  /*
    Le palier d'eau ne vaut que sur les points chargés pour cette zone. Gardé
    d'une zone à l'autre (#761), il vidait la liste de la suivante, où rien
    n'est encore cherché — et son `<select>` n'y existe pas encore pour le
    montrer (relecture adverse du 17/12).
  */
  const palierEau = poisZone.length > 0 ? detourEau : null
  const filtresActifs =
    palierEau !== null ||
    filters.minKm !== null ||
    filters.maxKm !== null ||
    filters.maxMinutes !== null ||
    filters.maxGain !== null ||
    filters.maxAwayKm !== null ||
    filters.shape !== 'all' ||
    filters.sol !== 'all'

  // Le GPS bouge en permanence — un relevé par seconde en marchant. Arrondir
  // la position ne suffisait pas : le tableau était recréé à chaque relevé,
  // donc les mémoïsations en aval tombaient quand même. On dépend des deux
  // nombres arrondis, qui eux ne changent que tous les ~100 m parcourus.
  const proximiteActive = filters.maxAwayKm !== null
  const lonArrondi =
    userPosition && proximiteActive
      ? Math.round(userPosition.lon * 1_000) / 1_000
      : null
  const latArrondi =
    userPosition && proximiteActive
      ? Math.round(userPosition.lat * 1_000) / 1_000
      : null
  const depuis = useMemo<LonLat | null>(
    () =>
      lonArrondi !== null && latArrondi !== null
        ? [lonArrondi, latArrondi]
        : null,
    [lonArrondi, latArrondi],
  )

  // Géométrie trouée : le seul défaut de donnée qui mérite d'être vu sans
  // ouvrir la fiche, parce qu'il fausse le pourcentage affiché juste à côté.
  const trouesById = useMemo(() => {
    const maintenant = new Date().toISOString()
    return new Map(
      itineraries.map((itin) => [
        itin.osmRelationId,
        hasGaps(assessItinerary(itin, maintenant)),
      ]),
    )
  }, [itineraries])

  const factsById = useMemo(
    () =>
      new Map(
        itineraries.map((itin) => [
          itin.osmRelationId,
          itineraryFacts(itin, depuis),
        ]),
      ),
    [itineraries, depuis],
  )

  const rows = useMemo(() => {
    const normalizedQuery = pourChercher(query.trim())
    const filtered = itineraries.filter((itin) => {
      /*
        Le palier d'eau (issue #156). Écarter un itinéraire sans détour connu
        n'est pas dire qu'il n'a pas d'eau : c'est dire qu'on n'en a pas
        trouvé dans le rayon examiné. La phrase sous la liste le rappelle,
        parce que le filtre seul ne peut pas le dire.
      */
      if (palierEau !== null) {
        const eau = detoursById.get(itin.osmRelationId)?.water
        if (eau === null || eau === undefined || eau > palierEau) return false
      }
      if (!networks.has(itin.network)) return false
      const facts = factsById.get(itin.osmRelationId)
      if (facts && !matchesFilters(facts, filters)) return false
      if (!normalizedQuery) return true
      return pourChercher(
        `${itin.ref ?? ''} ${itin.name ?? ''} ${texteDesParcours(itin)}`,
      ).includes(normalizedQuery)
    })
    return filtered
  }, [itineraries, query, networks, factsById, filters, palierEau, detoursById])

  /*
    Un long parcours est une ligne parmi les autres (#912) : il se trie sur
    son total, et ses tronçons gardent l'ordre de la marche. Le groupement se
    fait sur tout ce qui est chargé, pas sur ce que les filtres laissent :
    « reste 180 km » ne doit pas dépendre d'une case décochée.
  */
  const groupes = useMemo(() => {
    const { parcours, seuls } = grouperLesTroncons(itineraries)
    return {
      seuls: new Set(seuls),
      parcours: parcours.map((p) => ({
        parcours: p,
        avancement: avancementDuParcours(p.troncons, matching?.samples ?? [], coches),
      })),
    }
  }, [itineraries, matching, coches])

  const lignes = useMemo(() => {
    const visibles = new Set(rows)
    const pctOf = (id: number) => resultById.get(id)?.pct ?? 0
    const minutesOf = (id: number) => factsById.get(id)?.minutes ?? 0
    const toutes = [
      ...groupes.parcours
        .map((g) => ({ ...g, affiches: g.parcours.troncons.filter((t) => visibles.has(t)) }))
        .filter((g) => g.affiches.length > 0)
        .map((g) => ({
          ...g,
          itin: undefined,
          nom: nomComplet(g.parcours),
          pct: g.avancement.pct,
          metres: g.avancement.total,
          minutes: g.parcours.troncons.reduce((s, t) => s + minutesOf(t.osmRelationId), 0),
        })),
      ...rows
        .filter((itin) => groupes.seuls.has(itin))
        .map((itin) => ({
          parcours: undefined,
          itin,
          nom: displayName(itin),
          pct: pctOf(itin.osmRelationId),
          metres: itin.totalMeters,
          minutes: minutesOf(itin.osmRelationId),
        })),
    ]
    const parNom = (a: { nom: string }, b: { nom: string }) =>
      a.nom.localeCompare(b.nom, 'fr')
    return toutes.sort((a, b) => {
      switch (sortKey) {
        case 'pct':
          return b.pct - a.pct || parNom(a, b)
        case 'length':
          return b.metres - a.metres
        case 'duration':
          return a.minutes - b.minutes
        case 'name':
          return parNom(a, b)
      }
    })
  }, [rows, groupes, sortKey, resultById, factsById])

  const ligne = (itin: Itinerary, titre: string) => (
    <LigneDItineraire
      itin={itin}
      pct={resultById.get(itin.osmRelationId)?.pct ?? 0}
      facts={factsById.get(itin.osmRelationId)}
      eau={detoursById.get(itin.osmRelationId)?.water}
      troue={trouesById.get(itin.osmRelationId) === true}
      selected={selectedItineraryId === itin.osmRelationId}
      seuilBoucle={seuilBoucle}
      declare={coches.has(itin.osmRelationId)}
      titre={titre}
      onSelect={selectItinerary}
    />
  )

  if (itineraries.length === 0) return null

  const reinitialiser = () => {
    setLongueurIndex(0)
    setDureeIndex(0)
    setDeniveleIndex(0)
    setProximiteIndex(0)
    setShape('all')
    setSol('all')
    setDetourEau(null)
    setDepuisQuestion(null)
    setQuestion('')
    setIncompris([])
    setCompris([])
  }

  return (
    <details className={styles.section} open>
      <summary className="acc-summary">
        <h2 id="list-title" className="titre-2">
          Itinéraires ({rows.length})
        </h2>
      </summary>

      {/* Toujours là, pour qu'un changement de compte soit lu (#753). */}
      <p className="sr-only" role="status" data-testid="liste-annonce">
        {rows.length === 0
          ? 'Aucun itinéraire affiché'
          : `${String(rows.length)} itinéraire${rows.length > 1 ? 's affichés' : ' affiché'}`}
      </p>

      <div className={styles.filters}>
        <input
          type="search"
          className={styles.search}
          placeholder="Filtrer par nom ou ref…"
          aria-label="Filtrer les itinéraires par texte"
          data-testid="list-filter"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value)
          }}
        />
        <div
          className={styles.networkFilters}
          role="group"
          aria-label="Filtrer par réseau"
        >
          {RESEAUX_FILTRABLES.map((network) => (
            <label key={network} className={styles.networkToggle}>
              {/* Le nom dit le réseau en toutes lettres ; le sigle reste
                  peint. « ? » ou « INTER » ne disaient rien à un lecteur
                  d'écran (#754). */}
              <input
                type="checkbox"
                aria-label={NETWORK_LABELS[network]}
                checked={networks.has(network)}
                onChange={() => {
                  basculerReseau(network)
                }}
              />
              {NETWORK_BADGES[network]}
            </label>
          ))}
        </div>
        <label className={styles.sort}>
          Trier par{' '}
          <select
            value={sortKey}
            data-testid="list-sort"
            onChange={(e) => {
              setSortKey(e.target.value as SortKey)
            }}
          >
            <option value="pct">progression</option>
            <option value="name">nom</option>
            <option value="length">longueur</option>
            <option value="duration">durée</option>
          </select>
        </label>
      </div>

      {/*
        Ce qui est replié se dit (#322).

        Un GR absent de la liste sans que rien ne le signale est un mensonge
        par omission : la personne conclut qu'il n'y a pas de GR dans la
        zone, ce qui est faux. La ligne est **au-dessus** du panneau
        « Trouver une sortie », replié par défaut — le §6quinquies vaut aussi
        pour un lecteur : ce qui est replié par défaut est ce qu'on oublie
        par défaut.
      */}
      {masques.length > 0 && (
        <p className={styles.masques} data-testid="list-masques">
          {masques
            .map((m) => `${String(m.nombre)} ${NETWORK_BADGES[m.network]}`)
            .join(', ')}{' '}
          {masques.length === 1 && masques[0]?.nombre === 1
            ? 'est masqué'
            : 'sont masqués'}{' '}
          par le filtre de réseau.{' '}
          <button type="button" onClick={afficherTousLesReseaux}>
            Tout afficher
          </button>
        </p>
      )}

      <DiscoveryFiltersPanel
        filtresActifs={filtresActifs}
        question={question}
        setQuestion={setQuestion}
        lancerLaQuestion={lancerLaQuestion}
        compris={compris}
        incompris={incompris}
        depuisQuestion={depuisQuestion}
        longueurIndex={longueurIndex}
        setLongueurIndex={setLongueurIndex}
        dureeIndex={dureeIndex}
        setDureeIndex={setDureeIndex}
        deniveleIndex={deniveleIndex}
        setDeniveleIndex={setDeniveleIndex}
        shape={shape}
        setShape={setShape}
        sol={sol}
        setSol={setSol}
        proximiteIndex={proximiteIndex}
        setProximiteIndex={setProximiteIndex}
        reprendreLaMain={reprendreLaMain}
        hasPois={poisZone.length > 0}
        poisZoneLoading={poisZoneLoading}
        hasItineraries={itineraries.length > 0}
        chargerPoisDeLaZone={() => void chargerPoisDeLaZone()}
        detourEau={detourEau}
        setDetourEau={setDetourEau}
        poisZoneTronque={poisZoneTronque}
        proximiteFiltreActif={filters.maxAwayKm !== null}
        userPosition={userPosition}
        reinitialiser={reinitialiser}
      />

      {rows.length === 0 && (
        <p className={styles.hint} data-testid="list-empty">
          Aucun itinéraire ne correspond. Élargissez les critères — ou chargez
          une zone voisine.
        </p>
      )}

      <ul className={styles.list} data-testid="itinerary-list">
        {lignes.map((l) =>
          l.parcours ? (
            <ParcoursDansLaListe
              key={`parcours-${String(l.parcours.osmRelationId)}`}
              parcours={l.parcours}
              affiches={l.affiches}
              avancement={l.avancement}
              ligne={ligne}
            />
          ) : (
            <li key={l.itin.osmRelationId}>{ligne(l.itin, displayName(l.itin))}</li>
          ),
        )}
      </ul>
    </details>
  )
}
