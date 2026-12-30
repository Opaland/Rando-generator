import { useMemo } from 'react'
import { compteDeFermes, etatDesFermetures, type FermetureEmpruntee } from '../core/fermeture.ts'
import type { Fermeture, Itinerary } from '../core/types.ts'
import { formatAnciennete, formatDistance } from '../lib/format.ts'
import { useAppStore } from '../store/appStore.ts'
import { Avis } from './Avis.tsx'
import { LienAide } from './LienAide.tsx'
import styles from './AvisDeFermeture.module.css'

/** Chemins détaillés un par un ; la carte les montre tous. Jugement (§2). */
const MAX_DETAILLES = 5

const MOTIFS: Record<Fermeture['motif'], string> = {
  travaux: 'En travaux',
  pied: 'Interdit à pied',
  acces: 'Accès interdit',
}

/** Une passerelle fermée de 3 m (GR 37) s'écrivait « 0 m » : `formatDistance` arrondit à la dizaine. */
function longueur(metres: number): string {
  return metres < 10 ? 'moins de 10 m' : formatDistance(metres)
}

/** Ce que vaut la date : jamais « fermé depuis le », OSM ne le dit pas (#1102). */
function phraseDeDate({ date, source }: Fermeture): string {
  if (!date) return 'sans date'
  // En UTC : une date seule reculerait d'un jour aux Antilles.
  const jour = new Date(date).toLocaleDateString('fr-FR', { timeZone: 'UTC' })
  const age = formatAnciennete((Date.now() - Date.parse(date)) / 86_400_000)
  return `${source === 'verification' ? 'vérifié' : 'chemin modifié'} le ${jour} (${age})`
}

function LigneDeFermeture({ chemin }: { chemin: FermetureEmpruntee }) {
  return (
    <li>
      {MOTIFS[chemin.fermeture.motif]} sur{' '}
      {longueur(chemin.metres)}, {phraseDeDate(chemin.fermeture)}.{' '}
      <a
        href={`https://www.openstreetmap.org/way/${String(chemin.osmWayId)}`}
        target="_blank"
        rel="noreferrer"
        data-testid="fermeture-lien"
      >
        Voir dans OpenStreetMap
      </a>
    </li>
  )
}

/** Les tronçons qu'OpenStreetMap marque fermés, en tête de fiche (#1102). */
export function AvisDeFermeture({ itin }: { itin: Itinerary }) {
  const zone = useAppStore((s) => s.itineraries)
  const { fermes, verifie } = useMemo(() => etatDesFermetures(itin, zone), [itin, zone])
  const inconnue = !verifie && (
    <Avis ton="discret" mot="Fermetures non vérifiées" testId="detail-fermeture-inconnue">
      {' '}
      sur une partie de ce tracé&nbsp;: elle ne suit aucun chemin d’OpenStreetMap dans la zone
      ouverte. Si vous l’avez dessiné dans une autre zone, ouvrez-la.
    </Avis>
  )
  if (fermes.length === 0) return inconnue || null
  const metres = fermes.reduce((somme, c) => somme + c.metres, 0)
  const reste = fermes.length - MAX_DETAILLES
  return (
    <>
      <Avis
        ton="attention"
        mot={compteDeFermes(fermes.length)}
        testId="detail-fermeture"
        suite={
          <>
            <ul className={styles.liste}>
              {fermes.slice(0, MAX_DETAILLES).map((chemin) => (
                <LigneDeFermeture key={chemin.osmWayId} chemin={chemin} />
              ))}
            </ul>
            {reste > 0 && (
              <p className={styles.reste}>
                {reste === 1 ? 'Et un autre, barré' : `Et ${String(reste)} autres, barrés`} sur la carte.
              </p>
            )}
          </>
        }
      >
        {' '}
        dans OpenStreetMap, soit {longueur(metres)}. Renseignez-vous avant de partir&nbsp;: la
        situation a pu changer.
      </Avis>
      {inconnue}
    </>
  )
}

/**
 * Ce qu'OpenStreetMap ne sait pas, dit avec ou sans avertissement : une copie
 * de zone d'avant le 29/12 n'a pas posé la question, et bien des fermetures
 * n'y sont jamais saisies.
 */
export function FermeturesManquantes() {
  return (
    <li data-testid="detail-fermetures-manquantes">
      Beaucoup de fermetures ne sont pas dans OpenStreetMap&nbsp;: l’absence d’avertissement ne
      veut pas dire que le passage est libre.{' '}
      <LienAide section="prudence">Avant de partir</LienAide>
    </li>
  )
}
