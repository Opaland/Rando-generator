import {
  DEPARTEMENT_PAS_DE_CALAIS,
  DEPARTEMENT_COTES_D_ARMOR,
  DEPARTEMENT_DORDOGNE,
  DEPARTEMENT_CHARENTE,
  DEPARTEMENT_HERAULT,
  DEPARTEMENT_INDRE_ET_LOIRE,
  DEPARTEMENT_MAINE_ET_LOIRE,
  DEPARTEMENT_PYRENEES_ATLANTIQUES,
  DEPARTEMENT_LOIR_ET_CHER,
  DEPARTEMENT_SAONE_ET_LOIRE,
  DEPARTEMENT_DROME,
  DEPARTEMENT_CALVADOS,
  DEPARTEMENT_FINISTERE,
  DEPARTEMENT_GARD,
  DEPARTEMENT_GERS,
  DEPARTEMENT_HAUTE_GARONNE,
  DEPARTEMENT_LOIRE_ATLANTIQUE,
  DEPARTEMENT_HAUTE_SAVOIE,
  DEPARTEMENT_HAUTS_DE_SEINE,
  DEPARTEMENT_LOIRET,
  DEPARTEMENT_RHONE,
  DEPARTEMENT_SAVOIE,
} from '../lib/attribution.ts'
import type { CreditDepartemental } from './ReseauxDepartementaux.tsx'

/**
 * Les départements dont le réseau se dit, dans « Données et licences », par
 * la même phrase : dessiné en fond, sans nom, hors du pourcentage de la zone. Une ligne par
 * département plutôt qu'un `<li>` recopié.
 *
 * Sortie du composant le 10/12 : chaque département y ajoutait un import et
 * une ligne, et le septième l'a porté à son plafond de 100 lignes
 * (`plafondDesComposants.test.ts`) — après le Gers, le 08/12, qui l'avait
 * déjà dépassé. Ici, la liste peut grandir sans que le composant change.
 *
 * `reseau` remplace « réseau balisé du Département » quand le producteur ne
 * dit pas que son réseau est balisé (les Hauts-de-Seine, 16/12 : la fiche
 * parle d'« itinéraires ouverts à la randonnée », jamais de balisage).
 *
 * `horsDuPlan` tait « son plan des itinéraires de promenade et de randonnée » :
 * les « Balades vertes » de Saône-et-Loire sont un label à part, pas le PDIPR.
 */
export const TRONCONS_SANS_NOM: readonly {
  ou: string
  credit: CreditDepartemental
  reseau?: string
  horsDuPlan?: true
}[] = [
  { ou: 'Dans le Rhône', credit: DEPARTEMENT_RHONE },
  { ou: 'En Haute-Savoie', credit: DEPARTEMENT_HAUTE_SAVOIE },
  { ou: 'En Savoie', credit: DEPARTEMENT_SAVOIE },
  { ou: 'En Haute-Garonne', credit: DEPARTEMENT_HAUTE_GARONNE },
  { ou: 'Dans le Gers', credit: DEPARTEMENT_GERS },
  { ou: 'Dans le Gard', credit: DEPARTEMENT_GARD },
  { ou: 'Dans le Loiret', credit: DEPARTEMENT_LOIRET },
  {
    ou: 'Dans les Hauts-de-Seine',
    credit: DEPARTEMENT_HAUTS_DE_SEINE,
    reseau: 'réseau des itinéraires que le Département y inscrit',
  },
  {
    // La fiche (21/12) parle de boucles « inscrites », jamais de balisage.
    ou: 'En Dordogne',
    credit: DEPARTEMENT_DORDOGNE,
    reseau: 'réseau des boucles et liaisons que le Département y inscrit',
  },
  {
    // Apostrophe typographique, comme le crédit de la même phrase une fois
    // passé par `Producteur` (qui convertit) ; la carte, elle, l'affiche
    // droite (#889).
    ou: 'Dans les Côtes-d’Armor',
    credit: DEPARTEMENT_COTES_D_ARMOR,
    reseau: 'réseau des itinéraires que le Département y inscrit',
  },
  {
    ou: 'Dans le Finistère',
    credit: DEPARTEMENT_FINISTERE,
    reseau: 'réseau des itinéraires que le Département y inscrit',
  },
  {
    ou: 'En Loire-Atlantique',
    credit: DEPARTEMENT_LOIRE_ATLANTIQUE,
    reseau: 'réseau des itinéraires que le Département y inscrit',
  },
  {
    ou: 'En Charente',
    credit: DEPARTEMENT_CHARENTE,
    reseau: 'réseau des boucles que le Département publie',
  },
  {
    ou: "Dans l’Hérault",
    credit: DEPARTEMENT_HERAULT,
    reseau: 'réseau des itinéraires que le Département y publie',
  },
  {
    ou: 'En Indre-et-Loire',
    credit: DEPARTEMENT_INDRE_ET_LOIRE,
    reseau: 'réseau des chemins que le Département y inscrit',
  },
  {
    ou: 'En Maine-et-Loire',
    credit: DEPARTEMENT_MAINE_ET_LOIRE,
    reseau: 'réseau des chemins que le Département y inscrit',
  },
  {
    ou: 'Dans le Pas-de-Calais',
    credit: DEPARTEMENT_PAS_DE_CALAIS,
    reseau: 'réseau des itinéraires que le Département y inscrit',
  },
  {
    ou: 'Dans les Pyrénées-Atlantiques',
    credit: DEPARTEMENT_PYRENEES_ATLANTIQUES,
    reseau: 'réseau des chemins que le Département y inscrit',
  },
  {
    ou: 'Dans le Loir-et-Cher',
    credit: DEPARTEMENT_LOIR_ET_CHER,
    reseau: 'réseau des chemins que le Département y inscrit',
  },
  {
    ou: 'En Saône-et-Loire',
    credit: DEPARTEMENT_SAONE_ET_LOIRE,
    reseau: 'réseau des circuits « Balades vertes » du Département',
    horsDuPlan: true,
  },
  {
    ou: 'Dans la Drôme',
    credit: DEPARTEMENT_DROME,
    reseau: 'réseau des chemins que le Département y inscrit',
  },
  {
    ou: 'Dans le Calvados',
    credit: DEPARTEMENT_CALVADOS,
    reseau: 'réseau des chemins que le Département y inscrit',
  },
]
