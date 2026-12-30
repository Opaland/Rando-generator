import { useEffect, useRef, useState } from 'react'
import {
  RAYON_CORRIDOR_METRES,
  ZOOMS_TERRAIN,
  libelleTelechargement,
  ressourcesDeLaRandonnee,
  type ProgresTelechargement,
} from '../core/telechargement.ts'
import { itineraryCoords } from '../core/mapdata.ts'
import type { Itinerary } from '../core/types.ts'
import { useCouvertureDuFond } from '../lib/useCouvertureDuFond.ts'
import { tuileTemoin } from '../core/couvertureDuFond.ts'
import { emporter, emporterPois } from '../lib/emporter.ts'
import { formatOctets } from '../lib/format.ts'
import { releverLesVillages } from '../lib/releverLesVillages.ts'
import { conteneurServiceWorker } from '../lib/serviceWorker.ts'
import { fetchPoisOuEchec } from '../core/poi.ts'
import { useAppStore } from '../store/appStore.ts'
import { useVillages } from '../store/villages.ts'
import styles from './BoutonEmporter.module.css'

/**
 * « Emporter cette randonnée » (issue #153).
 *
 * Un composant à part, et pas trois lignes dans la fiche détail : il change
 * d'état à chaque tuile reçue, et la fiche entière n'a pas à se repeindre
 * cent fois pour cela — même raison que `PoigneeTexte`.
 *
 * Deux choses qu'il faut savoir en le lisant :
 *
 * - **le nombre de tuiles est exact ; le poids est mesuré mais pas
 *   affiché.** L'issue demandait « le budget affiché avant de lancer »,
 *   c'est-à-dire des mégaoctets. Ils sont connus depuis le 29/08
 *   (`docs/MESURE_TUILES.md`) — mais un corridor de village pèse « de
 *   l'ordre de quatre mégaoctets », avec des tuiles qui vont du simple au
 *   double, et choisir comment dire cette fourchette est une décision, pas
 *   une mesure (#397). Ce qui s'affiche avant reste donc un compte de
 *   tuiles, et ce qui s'affiche pendant et après sont des octets **reçus**,
 *   comptés par le service worker ;
 * - **fermer la fiche arrête le téléchargement.** Le corridor d'un GR de
 *   200 km compte des milliers de tuiles : rien ne doit continuer à
 *   marteler la Géoplateforme derrière un écran qu'on a quitté.
 */
export function BoutonEmporter({ itin }: { itin: Itinerary }) {
  const itineraryId = itin.osmRelationId
  const base = useAppStore((s) => s.db)
  const [coords] = useState(() => itineraryCoords(itin))
  /*
    Calculé une fois au montage, et non à chaque rendu : parcourir le
    corridor d'un long tracé sur cinq zooms n'est pas gratuit. La fiche pose
    un `key` sur l'identifiant de l'itinéraire — changer d'itinéraire
    remonte donc le composant, et le calcul se refait.
  */
  const [ressources] = useState(() =>
    ressourcesDeLaRandonnee(coords, {
      zooms: ZOOMS_TERRAIN,
      rayonMetres: RAYON_CORRIDOR_METRES,
    }),
  )
  const [progres, setProgres] = useState<ProgresTelechargement | null>(null)
  const [sansServiceWorker, setSansServiceWorker] = useState(false)
  /*
    Les points d'intérêt ne suivent pas le chemin des tuiles : Overpass
    répond en `POST`, que le Cache API ne sait pas ranger. Ils partent donc
    en parallèle, vers IndexedDB, et leur échec se dit séparément — il ne
    rend pas la randonnée moins emportée.
  */
  const [poisEmportes, setPoisEmportes] = useState<boolean | null>(null)
  const [villagesEmportes, setVillagesEmportes] = useState<boolean | 'attente' | null>(null)
  const arreter = useRef<(() => void) | null>(null)
  // Hors du plan IGN, rien à emporter : le bouton proposait des 404 (#593).
  const fond = useCouvertureDuFond(tuileTemoin(coords))

  const emporterLesPoints = async () => {
    if (!base) {
      setPoisEmportes(false)
      return
    }
    setPoisEmportes(
      await emporterPois(
        {
          recuperer: (trace) => fetchPoisOuEchec(trace),
          ecrire: (pois) => base.ecrirePoisEmportes(pois),
          maintenant: () => new Date(),
        },
        itineraryId,
        coords,
      ),
    )
  }
  const emporterLesVillages = async () => {
    try {
      const { releve, garde } = await releverLesVillages(itin, base)
      useVillages.getState().poser(itineraryId, releve, garde ? 'recu' : 'non-garde')
      setVillagesEmportes(garde)
    } catch {
      setVillagesEmportes(false)
    }
  }

  const ouvert = useRef(false)
  useEffect(() => {
    ouvert.current = true
    return () => {
      ouvert.current = false
      arreter.current?.()
      arreter.current = null
    }
  }, [])

  const adresses = [...ressources.tuiles]
  if (ressources.altimetrie) adresses.push(ressources.altimetrie)

  const enCours = progres !== null && !progres.fini
  const fini = progres?.fini === true
  const incomplet = fini && progres.echecs > 0

  // Pas pendant un téléchargement lancé avant la réponse : il continuerait
  // sans rien pour le suivre ni l'arrêter (relecture adverse du 27/10).
  if (fond === 'absent' && progres === null)
    return (
      <p className={styles.aide} role="status" data-testid="fond-indisponible">
        Fond de carte indisponible ici : le plan de l’IGN ne couvre pas cette
        zone, il n’y a donc rien à emporter.
      </p>
    )

  return (
    <div className={styles.bloc} data-testid="emporter-bloc">
      <button
        type="button"
        className="btn-primary"
        data-testid="itinerary-detail-emporter"
        disabled={adresses.length === 0 || enCours || (fini && !incomplet)}
        onClick={() => {
          // Relancer ne redemande que ce qui manque, et le poids s'ajoute (#1008).
          const demandees =
            incomplet && progres.manquantes?.length
              ? progres.manquantes
              : adresses
          const dejaRecus =
            demandees === adresses ? 0 : (progres?.octets ?? 0)
          const stop = emporter(conteneurServiceWorker(), demandees, (p) => {
            setProgres({ ...p, octets: p.octets + dejaRecus })
          })
          if (!stop) {
            setSansServiceWorker(true)
            return
          }
          setSansServiceWorker(false)
          arreter.current = stop
          // Au second appui, seuls des points d'intérêt manqués repartent.
          const poisADemander = progres === null || poisEmportes === false
          const villagesADemander = progres === null || villagesEmportes === false
          // L'un après l'autre : Overpass refuse vite deux requêtes de front.
          // L'attente est dite dès maintenant, la première comprise.
          if (villagesADemander) setVillagesEmportes('attente')
          void (async () => {
            if (poisADemander) await emporterLesPoints()
            // Fermer la fiche arrête tout, comme l'écran le promet.
            if (villagesADemander && ouvert.current) await emporterLesVillages()
          })()
          setProgres({
            faites: 0,
            total: demandees.length,
            octets: dejaRecus,
            echecs: 0,
            fini: false,
          })
        }}
      >
        {libelleTelechargement(
          progres,
          ressources.tuiles.length,
          ressources.octetsEstimes,
        )}
      </button>
      {progres === null && !sansServiceWorker && (
        <p className={styles.aide}>
          Fond de carte, relief, points d’eau et commerces des villages, gardés
          pour le jour où vous n’aurez pas de réseau. Le poids annoncé est une estimation, qui dépend du
          terrain&nbsp;; le poids réel s’affiche pendant le téléchargement.
        </p>
      )}
      {enCours && (
        <p className={styles.aide} role="status">
          Fermer cette fiche arrête le téléchargement ; ce qui est descendu
          reste.
        </p>
      )}
      {incomplet && (
        <p className={styles.aide} role="status" data-testid="emporter-manquantes">
          {formatOctets(progres.octets)} emportés.{' '}
          {progres.plein
            ? 'Cet appareil n’a plus de place pour le reste : libérez-en, puis relancez.'
            : 'Le réseau a refusé le reste : sans lui, la carte aura des trous ou le profil manquera. Relancez depuis une meilleure connexion.'}
        </p>
      )}
      {poisEmportes === false && (
        <p className={styles.aide} data-testid="emporter-sans-poi">
          Les points d’intérêt n’ont pas pu être emportés : sans réseau, la
          fiche n’aura ni points d’eau ni refuges.
          {!incomplet && ' Le fond de carte et le relief, eux, sont là.'}
        </p>
      )}
      {fini && villagesEmportes === 'attente' && (
        <p className={styles.aide} role="status">
          Recherche des commerces des villages… Gardez cette fiche ouverte encore un instant.
        </p>
      )}
      {villagesEmportes === false && (
        <p className={styles.aide} role="status" data-testid="emporter-sans-villages">
          Les commerces et services des villages n’ont pas pu être emportés.
          «&nbsp;Au village&nbsp;», plus bas, permet de les redemander.
        </p>
      )}
      {sansServiceWorker && (
        <p className={styles.aide} role="status">
          Le mode hors-ligne n’est pas encore actif : il s’installe à la
          première visite, après la carte et la zone. Réessayez dans une
          minute, puis rechargez la page. S’il ne vient toujours pas, c’est que
          le navigateur ne l’autorise pas ici : il demande une adresse en{' '}
          <code>https</code>.
        </p>
      )}
    </div>
  )
}
