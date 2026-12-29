import type { Definition } from '../lib/signesDeLaListe.ts'
import styles from './Definitions.module.css'

/** Des mots et leur sens, dépliés sous un résumé : la légende et la liste (#763). */
export function Definitions({ entrees }: { entrees: readonly Definition[] }) {
  return (
    <dl className={styles.definitions}>
      {entrees.map(({ terme, sens }) => (
        <div key={terme}>
          <dt>{terme}</dt> <dd>{sens}</dd>
        </div>
      ))}
    </dl>
  )
}
