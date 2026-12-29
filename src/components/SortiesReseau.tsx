import { useMemo } from 'react'
import { useAppStore } from '../store/appStore.ts'
import { resumerJournal, libelleDestination } from '../core/journalSortant.ts'
import { useDefilerVersAlerte } from '../lib/useDefilerVersAlerte.ts'
import { SectionDAPropos } from './SectionDAPropos.tsx'
import { Avis } from './Avis.tsx'
import styles from './SortiesReseau.module.css'

/**
 * Montrer ce qui sort, au lieu de répéter que rien ne sort (issue #178).
 *
 * La promesse de Sentiers est écrite partout et prouvée nulle part. Ce
 * panneau la remplace par trois choses vérifiables : un chiffre, sa
 * décomposition par service, et la place des traces là-dedans — aucune.
 *
 * Ce qu'il ne dit pas est aussi important. Il ne prétend pas compter
 * « tout le trafic » : il compte les requêtes que l'application émet par
 * `fetch` et `XMLHttpRequest`, ce que l'instrumentation couvre réellement.
 * Les ressources chargées par le navigateur lui-même — images de la page,
 * polices — n'y passent pas, et le panneau ne fait pas semblant de les
 * voir.
 */
export function SortiesReseau({ ouvert }: { ouvert: boolean }) {
  const sorties = useAppStore((s) => s.sortiesReseau)
  const tracks = useAppStore((s) => s.tracks)
  const avecTrace = useAppStore((s) => s.requetesAvecTrace)
  const resume = useMemo(() => resumerJournal(sorties), [sorties])
  /*
    Ce panneau reste monté derrière la boîte de dialogue « À propos »,
    fermée par défaut : sans ceci, une alerte rendue ici a un rectangle
    valide et reste hors champ, soit parce que la boîte est haute de
    3 000 px pour 600 px visibles, soit parce que la donnée est arrivée
    avant que quelqu'un l'ouvre — `scrollIntoView` n'ayant alors rien
    ramené, faute d'être affiché (issue #499, même famille que #497 ;
    `ouvert` est donc passé en second argument, voir useDefilerVersAlerte).
  */
  const alerteInconnues = useDefilerVersAlerte<HTMLDivElement>(
    resume.inconnues.length > 0,
    ouvert,
  )
  const alerteFuite = useDefilerVersAlerte<HTMLDivElement>(
    avecTrace > 0,
    ouvert,
  )

  return (
    <SectionDAPropos cle="compteur" className={styles.bloc} testId="sorties-reseau">
      <p className={styles.chiffre}>
        <strong data-testid="sorties-total">{resume.total}</strong>{' '}
        {resume.total === 1 ? 'requête envoyée' : 'requêtes envoyées'}
        {tracks.length > 0 && (
          <>
            {' · '}
            <strong data-testid="sorties-traces">{avecTrace}</strong>{' '}
            {avecTrace === 1 ? 'contenait' : 'contenaient'}{' '}
            {tracks.length === 1
              ? 'un point de votre sortie'
              : 'un point de vos sorties'}
          </>
        )}
      </p>

      {resume.total === 0 ? (
        <p className={styles.rien}>
          Rien n’est encore parti. Charger une zone ou afficher la carte fera
          apparaître des lignes ici.
        </p>
      ) : (
        <ul className={styles.liste}>
          {resume.parDestination.map((groupe) => (
            <li key={groupe.destination}>
              <span className={styles.nom}>
                {libelleDestination(groupe.destination)}
              </span>
              <span className={styles.hotes}>{groupe.hotes.join(', ')}</span>
              <span className={styles.nombre}>{groupe.nombre}</span>
            </li>
          ))}
        </ul>
      )}

      {resume.inconnues.length > 0 && (
        <Avis
          boite={alerteInconnues}
          ton="attention"
          mot="Inventaire incomplet."
          className={styles.inconnue}
          role="alert"
          testId="sorties-inconnues"
        >
          {' '}
          {resume.inconnues.length === 1
            ? 'Une destination n’est pas répertoriée dans cette page : '
            : 'Des destinations ne sont pas répertoriées dans cette page : '}
          <strong>{resume.inconnues.join(', ')}</strong>. C’est un défaut, et il
          mérite d’être signalé.
        </Avis>
      )}

      {avecTrace > 0 && (
        <Avis
          boite={alerteFuite}
          ton="erreur"
          mot={
            avecTrace === 1
              ? 'Une requête emportait un point de vos sorties.'
              : `${String(avecTrace)} requêtes emportaient un point de vos sorties.`
          }
          className={styles.inconnue}
          role="alert"
          testId="fuite-trace"
        >
          {' '}
          C’est un défaut grave, et il mérite d’être signalé.
        </Avis>
      )}

      <p className={styles.note}>
        Ce compteur porte sur les requêtes émises par l’application. Le second
        chiffre est <strong>mesuré</strong>&nbsp;: l’adresse et le contenu de
        chaque requête sont comparés à des points prélevés dans vos sorties, du
        départ à l’arrivée, et dans la sortie en cours. Ce qu’il ne voit pas
        est écrit dans <code>src/core/fuiteDeTrace.ts</code>&nbsp;: un envoi
        binaire, un parcours transformé avant de partir, et ce que demande le
        service worker — les tuiles d’un itinéraire qu’on emporte.
      </p>
    </SectionDAPropos>
  )
}
