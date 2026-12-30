import { useMemo, useState } from 'react'
import {
  OUTILS_DU_GUIDE,
  PROPOSER,
  executerOutilDuGuide,
  propositionsRetenues,
  type DonneesDuGuide,
  type Proposition,
} from '../core/guideDeSortie.ts'
import { CONSIGNE_GUIDE, verdictDuTexte } from '../core/redactionClaude.ts'
import { displayName } from '../lib/format.ts'
import { useAppStore } from '../store/appStore.ts'
import { useCleClaude } from '../store/cleClaude.ts'
import { Avis } from './Avis.tsx'
import { AvisDuMessage } from './AvisDuMessage.tsx'
import { LienReglageClaude } from './LienReglageClaude.tsx'
import styles from './RedactionClaude.module.css'

type Etat =
  | { etape: 'repos' }
  | { etape: 'envoi' }
  | { etape: 'reponse'; propositions: Proposition[]; texte: string; modele: string; coutDollars: number | null; envoye: object; donnees: DonneesDuGuide }
  | { etape: 'retenu'; inconnus: number[]; envoye: object; donnees: DonneesDuGuide }
  | { etape: 'erreur'; message: string; cleRefusee?: boolean }

const DOLLARS = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'USD', maximumFractionDigits: 3 })

/** Longueur du champ : une ligne, comme pour les questions (§2, présentation). */
const LONGUEUR_MAX = 300

/**
 * Le guide de sortie : la personne décrit ce qu'elle veut, Claude cherche
 * dans les itinéraires de la zone (`core/guideDeSortie`) et en propose trois
 * au plus. Il ne change rien : toucher une proposition ouvre sa fiche.
 * Une raison qui porte un nombre absent de la recherche retient tout.
 */
export function GuideDeSortie() {
  const cle = useCleClaude((s) => s.cle)
  const itineraires = useAppStore((s) => s.itineraries)
  const resultats = useAppStore((s) => s.matching?.results)
  const declares = useAppStore((s) => s.parcoursDeclares)
  const seuilBoucle = useAppStore((s) => s.completionPct)
  const selectItinerary = useAppStore((s) => s.selectItinerary)
  const focusOn = useAppStore((s) => s.focusOn)
  // Un objet par état des données : une réponse qui en porte un autre est caduque.
  const donnees = useMemo<DonneesDuGuide>(
    () => ({
      itineraires,
      resultats: resultats ?? null,
      seuilBoucle,
      coches: new Set(declares.map((d) => d.itineraryId)),
    }),
    [itineraires, resultats, seuilBoucle, declares],
  )
  const [demande, setDemande] = useState('')
  const [etat, setEtat] = useState<Etat>({ etape: 'repos' })

  if (!cle || !itineraires.some((i) => i.network !== 'PERSO')) return null
  const caduque =
    (etat.etape === 'reponse' || etat.etape === 'retenu') && etat.donnees !== donnees

  const chercher = async () => {
    const posee = demande.trim()
    if (!posee) return
    setEtat({ etape: 'envoi' })
    let module: typeof import('../lib/claude.ts')
    try {
      module = await import('../lib/claude.ts')
    } catch {
      setEtat({ etape: 'erreur', message: 'Hors ligne : Claude n’est pas joignable.' })
      return
    }
    try {
      const r = await module.repondre(
        cle,
        CONSIGNE_GUIDE,
        posee,
        OUTILS_DU_GUIDE,
        (nom, entree) => executerOutilDuGuide(nom, entree, donnees),
        PROPOSER,
      )
      const propositions = propositionsRetenues(r.finale)
      const envoye = { question: posee, resultats: r.resultats }
      const verdict = verdictDuTexte([r.texte, ...propositions.map((p) => p.raison)].join('\n'), envoye)
      setEtat(
        verdict.montrable
          ? { etape: 'reponse', propositions, texte: r.texte, modele: r.modele, coutDollars: r.coutDollars, envoye, donnees }
          : { etape: 'retenu', inconnus: verdict.inconnus, envoye, donnees },
      )
    } catch (erreur) {
      setEtat({
        etape: 'erreur',
        message: erreur instanceof module.ErreurClaude ? erreur.message : 'La demande n’a pas abouti.',
        cleRefusee: erreur instanceof module.ErreurClaude && erreur.cleRefusee,
      })
    }
  }

  return (
    <section data-testid="guide-sortie">
      <form
        className={styles.ligne}
        onSubmit={(e) => {
          e.preventDefault()
          void chercher()
        }}
      >
        <label>
          Demander une sortie à Claude{' '}
          <input
            type="text"
            maxLength={LONGUEUR_MAX}
            value={demande}
            placeholder="Une boucle de 10 km pas encore faite"
            onChange={(e) => {
              setDemande(e.target.value)
            }}
            data-testid="guide-champ"
          />
        </label>
        <button type="submit" disabled={etat.etape === 'envoi' || !demande.trim()} data-testid="guide-demander">
          {etat.etape === 'envoi' ? 'Claude cherche…' : 'Proposer'}
        </button>
      </form>
      <p className={styles.aide}>
        Claude reçoit votre demande, puis les itinéraires publics de la zone
        qu’il cherche, avec la part que vous en avez parcourue et ceux déjà faits — jamais votre
        position, le parcours GPS d’une sortie ni vos itinéraires personnels.
      </p>
      {caduque && (
        <Avis
          ton="discret"
          mot="La zone ou votre avancement ont changé"
          role="status"
          testId="guide-caduque"
        >
          {' '}
          depuis cette réponse : redemandez.
        </Avis>
      )}
      {!caduque && etat.etape === 'reponse' && (
        <div data-testid="guide-reponse">
          {etat.propositions.length === 0 && <p className={styles.texte}>{etat.texte}</p>}
          <ol>
            {etat.propositions.map((p) => {
              const itineraire = itineraires.find((i) => i.osmRelationId === p.id)
              if (!itineraire) return null
              return (
                <li key={p.id}>
                  <button
                    type="button"
                    className="btn-link"
                    data-testid="guide-ouvrir"
                    onClick={() => {
                      selectItinerary(p.id)
                      const depart = itineraire.ways[0]?.coords[0]
                      if (depart) focusOn(depart)
                    }}
                  >
                    {displayName(itineraire)}
                  </button>
                  <p className={styles.texte}>{p.raison}</p>
                </li>
              )
            })}
          </ol>
          <p className={styles.aide}>
            Écrit par {etat.modele}
            {etat.coutDollars !== null && ` — coût ${DOLLARS.format(etat.coutDollars)}`}. Aucun
            nombre n’y est inventé : chacun figure dans ce qui a été envoyé.
          </p>
        </div>
      )}
      {!caduque && etat.etape === 'retenu' && (
        <Avis ton="discret" mot="Réponse non affichée" role="status" testId="guide-retenu">
          {' '}
          : elle contenait un nombre qui ne vient pas des
          itinéraires ({etat.inconnus.join(', ') || 'rien de lisible'}). Vous pouvez redemander.
        </Avis>
      )}
      {(etat.etape === 'reponse' || etat.etape === 'retenu') && (
        <details className={styles.envoye}>
          <summary data-testid="guide-envoye">Ce qui est parti chez Anthropic</summary>
          <pre data-testid="guide-faits">{JSON.stringify(etat.envoye, null, 1)}</pre>
        </details>
      )}
      {etat.etape === 'erreur' && (
        <AvisDuMessage
          ton="echec"
          message={etat.message}
          defaut="Demande refusée."
          role="alert"
          testId="guide-erreur"
        >
          {' '}
          {etat.cleRefusee && <LienReglageClaude />}
        </AvisDuMessage>
      )}
    </section>
  )
}
