import { useEffect, useRef, useState } from 'react'
import { lienSortant } from '../core/lienSortant.ts'
import { OverpassError } from '../core/overpass.ts'
import type { Itinerary } from '../core/types.ts'
import {
  ECART_AU_VILLAGE_METRES,
  GENRES_DE_SERVICE,
  mentionDuReleve,
  type GenreDeService,
  type ServiceDeVillage,
  type Village,
} from '../core/village.ts'
import { formatDistance, formatKm } from '../lib/format.ts'
import { faitsAnnonces } from '../lib/poiDisplay.ts'
import { releverLesVillages } from '../lib/releverLesVillages.ts'
import { useAppStore } from '../store/appStore.ts'
import { useVillages } from '../store/villages.ts'
import { Avis } from './Avis.tsx'
import fiche from './ItineraryDetail.module.css'
import styles from './AuVillage.module.css'

const TITRES: Record<GenreDeService, string> = {
  ravitaillement: 'Ravitaillement',
  lit: 'Où dormir',
  repas: 'Où manger',
  mairie: 'Mairie',
  depannage: 'Dépannage',
}

/**
 * Combien de services d'un genre s'écrivent, du plus proche au plus lointain ;
 * le reste est compté. Au jugement (§2) : un bourg a dix-sept restaurants
 * (La Voulte-sur-Rhône, mesuré le 30/12), et la mairie est après eux.
 */
const SERVICES_ECRITS = 4

function LigneDeService({ service }: { service: ServiceDeVillage }) {
  const site = lienSortant(service.details.website)
  const faits = [`à ${formatDistance(service.ecartMetres)}`, ...faitsAnnonces(service.details)]
  return (
    <li>
      <strong>{service.nom ?? service.nature}</strong>
      {service.nom && ` (${service.nature})`}
      <span className={styles.faits}>
        {' '}
        {faits.join(' · ')}
        {site && (
          <>
            {' · '}
            <a href={site} target="_blank" rel="noreferrer">
              site
            </a>
          </>
        )}
      </span>
    </li>
  )
}

function UnVillage({ village }: { village: Village }) {
  const genres = GENRES_DE_SERVICE.map((genre) => ({
    genre,
    services: village.services.filter((s) => s.genre === genre),
  })).filter(({ services }) => services.length > 0)
  return (
    <details className={styles.village} data-testid="village">
      <summary>
        <span className={styles.nom}>{village.nom ?? 'Hors d’un village'}</span>
        <span className={styles.faits}>
          {village.nom &&
            `vers le km ${formatKm(village.metresLeLongDuTrace).replace(' km', '')}, à ${formatDistance(village.ecartMetres)} · `}
          {genres.map(({ genre }) => TITRES[genre].toLowerCase()).join(', ')}
        </span>
      </summary>
      {genres.map(({ genre, services }) => (
        <div key={genre}>
          <h5 className={`titre-3 ${styles.genre}`}>{TITRES[genre]}</h5>
          <ul className={styles.services}>
            {services.slice(0, SERVICES_ECRITS).map((service) => (
              <LigneDeService key={service.id} service={service} />
            ))}
            {services.length > SERVICES_ECRITS && (
              <li className={styles.faits}>
                et {services.length - SERVICES_ECRITS}{' '}
                {services.length - SERVICES_ECRITS > 1 ? 'autres' : 'autre'}, plus loin du tracé
              </li>
            )}
          </ul>
        </div>
      ))}
    </details>
  )
}

/**
 * Ce qu'il y a aux villages que l'itinéraire traverse (#285), à la demande :
 * la requête est lourde, et la fiche en fait déjà une à son ouverture. Ce qu'on
 * a cherché ou emporté revient de la réserve, daté, avec ou sans réseau (#1135).
 */
export function AuVillage({ itin }: { itin: Itinerary }) {
  const id = itin.osmRelationId
  const base = useAppStore((s) => s.db)
  const { itineraryId, releve, origine, ouvrir, poser } = useVillages()
  const trouves = itineraryId === id ? releve : null
  const [enCours, setEnCours] = useState(false)
  const [erreur, setErreur] = useState<string | null>(null)
  const titre = useRef<HTMLHeadingElement>(null)
  const bouton = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    ouvrir(id)
  }, [id, ouvrir])
  useEffect(() => {
    base?.lirePoisEmportes(id).then(
      (reserve) => {
        if (reserve?.villages) poser(id, reserve.villages, 'reserve')
      },
      () => undefined, // Réserve illisible : la recherche reste proposée.
    )
  }, [base, id, poser])

  if (itin.ways.every((way) => way.coords.length < 2)) return null

  const chercher = async () => {
    setEnCours(true)
    setErreur(null)
    try {
      const lus = await releverLesVillages(itin, base)
      // Le bouton part avec la réponse : le focus va au titre de la section,
      // sauf si la personne l'a posé ailleurs en attendant.
      if (document.activeElement === bouton.current) titre.current?.focus({ preventScroll: true })
      poser(id, lus.releve, lus.garde ? 'recu' : 'non-garde')
    } catch (e) {
      setErreur(
        e instanceof OverpassError ? e.message : 'La recherche des villages n’a pas abouti.',
      )
    } finally {
      setEnCours(false)
    }
  }

  return (
    <section className={fiche.section} aria-labelledby="village-title" data-testid="au-village">
      <h4 id="village-title" ref={titre} tabIndex={-1} className={`titre-3 ${fiche.sectionTitle}`}>
        Au village
      </h4>
      {(!trouves || origine !== 'recu') && (
        <button
          ref={bouton}
          type="button"
          className="btn-secondary"
          data-testid="village-chercher"
          aria-disabled={enCours}
          onClick={() => {
            if (!enCours) void chercher()
          }}
        >
          {enCours
            ? 'Recherche des villages…'
            : trouves
              ? 'Chercher à nouveau'
              : 'Chercher commerces et services'}
        </button>
      )}
      <div role="status">
        {erreur && (
          <Avis ton="echec" mot="Recherche impossible." testId="village-erreur">
            {' '}
            {erreur}
          </Avis>
        )}
        {trouves && (
          <p className={fiche.hint} data-testid="village-bilan">
            {trouves.villages.length === 0
              ? `Aucun commerce ni service connu d’OpenStreetMap à moins de ${formatDistance(ECART_AU_VILLAGE_METRES)} du tracé.`
              : `À moins de ${formatDistance(ECART_AU_VILLAGE_METRES)} du tracé, à vol d’oiseau, dans l’ordre du chemin. OpenStreetMap ne sait pas si un commerce est ouvert, surtout hors saison : téléphonez avant de compter dessus.`}
            {trouves.coupes.length > 0 &&
              ` Liste incomplète : trop de réponses pour ${trouves.coupes.map((g) => `« ${TITRES[g].toLowerCase()} »`).join(', ')}.`}
            {trouves.interrompu && ' Liste incomplète : la recherche s’est arrêtée avant la fin.'}
          </p>
        )}
        {trouves && origine === 'non-garde' && (
          <p className={fiche.hint} data-testid="village-non-garde">
            Ce relevé n’a pas pu être gardé sur cet appareil&nbsp;: il ne sera pas là sans réseau.
          </p>
        )}
        {trouves && origine === 'reserve' && (
          <p className={fiche.hint} data-testid="village-garde">
            {mentionDuReleve(trouves.releveLe, new Date())}
          </p>
        )}
      </div>
      {trouves?.villages.map((village) => (
        <UnVillage key={village.nom ?? ''} village={village} />
      ))}
    </section>
  )
}
