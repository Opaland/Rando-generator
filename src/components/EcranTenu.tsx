import { useEcranTenu } from '../store/ecranTenu.ts'
import styles from './Enregistreur.module.css'

/**
 * Pendant la marche, l'écran s'éteindra-t-il tout seul ? (#913)
 *
 * Les deux cas se disent : la personne va mettre son téléphone en poche en
 * comptant dessus, et un verrou refusé en silence coûterait le tracé. On
 * parle d'une demande, pas d'une garantie : voir `EcranTenu` du store.
 *
 * Muet tant que le navigateur n'a pas répondu, pour qu'un lecteur d'écran
 * n'entende pas les deux phrases l'une après l'autre.
 */
export function EcranTenu() {
  const tenu = useEcranTenu((s) => s.tenu)
  return (
    <p className={styles.aide} role="status" data-testid="sortie-ecran-tenu">
      {tenu === true &&
        'Sentiers a demandé à l’écran de rester allumé. Ne le verrouillez pas vous-même.'}
      {tenu === false &&
        'L’écran peut s’éteindre tout seul ici : gardez-le allumé, sinon la localisation risque de s’arrêter.'}
    </p>
  )
}
