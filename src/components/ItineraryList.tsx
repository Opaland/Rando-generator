import { useMemo } from 'react'
import { useAppStore } from '../store/appStore.ts'
import { itineraryFacts } from '../core/discovery.ts'
import { assessItinerary, hasGaps } from '../core/dataQuality.ts'
import {
  avancementDuParcours,
  grouperLesTroncons,
} from '../core/parcoursEnTroncons.ts'
import type { Itinerary, LonLat, Network } from '../core/types.ts'
import { displayName, nomComplet } from '../lib/format.ts'
import { ExplicationDesSignes } from './ExplicationDesSignes.tsx'
import { LigneDItineraire } from './LigneDItineraire.tsx'
import { LienAide } from './LienAide.tsx'
import { EtatVide } from './EtatVide.tsx'
import { ParcoursDansLaListe } from './ParcoursDansLaListe.tsx'
import { NETWORK_BADGES, nomParlant } from '../lib/networkDisplay.ts'
import { direLesMasques } from '../lib/reseauxMasques.ts'
import { detoursParItineraire, type DetoursPoi } from '../core/poisDeZone.ts'
import { RESEAUX_FILTRABLES } from '../core/reseaux.ts'
import { comptesMasques } from '../core/lisibilite.ts'
import { useReseauxVisibles } from '../store/reseauxVisibles.ts'
import {
  filtresPoses,
  palierDEau,
  poserFiltre,
  useFiltresDeSortie,
  type SortKey,
} from '../store/filtresDeSortie.ts'
import { criteresAElargir, conseilDeListeVide, LISTE_VIDE } from '../core/listeVide.ts'
import { criteresDeListe } from './criteresDeListe.ts'
import styles from './ItineraryList.module.css'

/*
  Les filtres vivent dans un store et non dans des `useState` : en
  disposition compacte, la liste est démontée hors de son onglet, et un
  aller-retour par la carte les remettait à zéro (#761).
*/
const setQuery = poserFiltre('query')
const setSortKey = poserFiltre('sortKey')

export function ItineraryList() {
  const itineraries = useAppStore((s) => s.itineraries)
  const poisZone = useAppStore((s) => s.poisZone)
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

  const filters = useMemo(
    () =>
      filtresPoses({
        longueurIndex,
        dureeIndex,
        deniveleIndex,
        proximiteIndex,
        shape,
        sol,
        depuisQuestion,
      }),
    [longueurIndex, dureeIndex, deniveleIndex, proximiteIndex, shape, sol, depuisQuestion],
  )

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
  const ditMasques = direLesMasques(masques)

  const palierEau = palierDEau(detourEau, poisZone.length > 0)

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

  // Les mêmes critères filtrent la liste et disent, vide, lequel élargir (#744).
  const criteres = useMemo(
    () => criteresDeListe({ query, networks, factsById, filters, palierEau, detoursById }),
    [query, networks, factsById, filters, palierEau, detoursById],
  )

  const rows = useMemo(
    () => itineraries.filter((itin) => criteres.every((c) => c.passe(itin))),
    [itineraries, criteres],
  )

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
          placeholder="Filtrer par nom ou numéro…"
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
              {/* Le nom dit le sigle peint, puis le réseau en toutes lettres. « ? » ou « INTER » ne disaient rien à un lecteur
                  d'écran (#754). */}
              <input
                type="checkbox"
                aria-label={nomParlant(network)}
                checked={networks.has(network)}
                onChange={() => {
                  basculerReseau(network)
                }}
              />
              {NETWORK_BADGES[network]}
            </label>
          ))}
        </div>
        <LienAide section="reseaux">Ce que veulent dire ces cases</LienAide>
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
        zone, ce qui est faux. La ligne est donc dans la liste
        elle-même, et jamais derrière un repli.
      */}
      {masques.length > 0 && (
        <p className={styles.masques} data-testid="list-masques">
          {ditMasques.compte} {ditMasques.pluriel ? 'sont' : 'est'}{' '}
          {ditMasques.participe} par le filtre de réseau.{' '}
          <button type="button" onClick={afficherTousLesReseaux}>
            Tout afficher
          </button>
        </p>
      )}

      {rows.length === 0 && (
        <EtatVide mot={LISTE_VIDE} testId="list-empty">
          <p>{conseilDeListeVide(criteresAElargir(itineraries, criteres))}</p>
        </EtatVide>
      )}

      <ExplicationDesSignes
        seuilBoucle={seuilBoucle}
        lignes={rows.map((itin) => ({
          itin,
          facts: factsById.get(itin.osmRelationId),
          eau: detoursById.get(itin.osmRelationId)?.water,
          troue: trouesById.get(itin.osmRelationId) === true,
          pct: resultById.get(itin.osmRelationId)?.pct ?? 0,
        }))}
      />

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
