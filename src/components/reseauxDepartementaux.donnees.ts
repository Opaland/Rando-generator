import {
  DEPARTEMENT_ALPES_DE_HAUTE_PROVENCE,
  DEPARTEMENT_GERS,
  DEPARTEMENT_HAUTE_GARONNE,
  DEPARTEMENT_HAUTE_SAVOIE,
  DEPARTEMENT_LOIRET,
  DEPARTEMENT_RHONE,
  DEPARTEMENT_SAVOIE,
} from '../lib/attribution.ts'
import type { CreditDepartemental } from './ReseauxDepartementaux.tsx'

/**
 * Les départements dont le réseau se dit, dans « Données et licences », par
 * la même phrase : dessiné en fond, sans nom, sans compter. Une ligne par
 * département plutôt qu'un `<li>` recopié.
 *
 * Sortie du composant le 10/12 : chaque département y ajoutait un import et
 * une ligne, et le septième l'a porté à son plafond de 100 lignes
 * (`plafondDesComposants.test.ts`) — après le Gers, le 08/12, qui l'avait
 * déjà dépassé. Ici, la liste peut grandir sans que le composant change.
 */
export const TRONCONS_SANS_NOM: readonly { ou: string; credit: CreditDepartemental }[] = [
  { ou: 'Dans le Rhône', credit: DEPARTEMENT_RHONE },
  { ou: 'En Haute-Savoie', credit: DEPARTEMENT_HAUTE_SAVOIE },
  { ou: 'En Savoie', credit: DEPARTEMENT_SAVOIE },
  { ou: 'En Haute-Garonne', credit: DEPARTEMENT_HAUTE_GARONNE },
  { ou: 'Dans le Gers', credit: DEPARTEMENT_GERS },
  { ou: 'Dans le Loiret', credit: DEPARTEMENT_LOIRET },
  { ou: 'Dans les Alpes-de-Haute-Provence', credit: DEPARTEMENT_ALPES_DE_HAUTE_PROVENCE },
]
