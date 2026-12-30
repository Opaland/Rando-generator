import {
  DEPARTEMENT_AIN,
  DEPARTEMENT_ALLIER,
  DEPARTEMENT_ALPES_DE_HAUTE_PROVENCE,
  DEPARTEMENT_DOUBS,
  DEPARTEMENT_EURE_ET_LOIR,
  DEPARTEMENT_ISERE,
  DEPARTEMENT_PUY_DE_DOME,
} from '../lib/attribution.ts'
import { TRONCONS_SANS_NOM } from './reseauxDepartementaux.donnees.ts'

/**
 * Les PDIPR départementaux dans « Données et licences » (#87), en fond, hors du pourcentage de la zone (#909).
 *
 * Sortis de `DonneesEtLicences.tsx` le 09/11, quand le Rhône l'a porté à
 * 134 lignes pour un plafond de 120 — la même réponse qu'au 18/10 : un
 * sous-composant cohérent plutôt qu'un plafond relevé. Le lien, le nom et la
 * licence viennent du crédit de la carte (`lib/attribution.ts`) : écrits une
 * seconde fois ici, ils divergeraient (CLAUDE.md §4ter).
 */
export interface CreditDepartemental {
  readonly devant?: string
  readonly qui: string
  readonly licence?: string
  readonly lien: string
}

function Producteur({ credit }: { credit: CreditDepartemental }) {
  return (
    <>
      ©&nbsp;
      {credit.devant}
      <a href={credit.lien} target="_blank" rel="noreferrer">
        {credit.qui}
      </a>
      {credit.licence ? `, ${credit.licence}` : ''}
    </>
  )
}
const PLAN = 'son plan des itinéraires de promenade et de randonnée'

export function ReseauxDepartementaux() {
  return (
    <>
      <li>
        En Isère, le <strong>réseau balisé du Département</strong> ({PLAN},{' '}
        <Producteur credit={DEPARTEMENT_ISERE} />) est dessiné en fond, en
        gris&nbsp;: ses tronçons ne portent ni nom ni numéro, ils ne se suivent
        donc pas et ne comptent pas dans le pourcentage de la zone. Ceux de Grenoble-Alpes
        Métropole n’y sont pas&nbsp;: le jeu publié les place au large de
        l’Afrique.
      </li>
      <li>
        Dans l’Ain, les <strong>boucles du Département</strong> ({PLAN},{' '}
        <Producteur credit={DEPARTEMENT_AIN} />) sont dessinées en fond, de la
        même façon&nbsp;: elles portent un nom, mais une partie d’entre elles
        existe déjà dans OpenStreetMap, et elles ne comptent pas dans le
        pourcentage de la zone tant qu’on ne sait pas les distinguer.
      </li>
      <li>
        Dans le Puy-de-Dôme, les <strong>itinéraires du Département</strong> ({PLAN},{' '}
        <Producteur credit={DEPARTEMENT_PUY_DE_DOME} />) sont dessinés en fond
        comme les boucles de l’Ain, sans leur nom&nbsp;: la plupart existent
        déjà dans OpenStreetMap, et ils ne comptent pas dans le pourcentage de la zone.
      </li>
      <li>
        Dans l’Allier, le <strong>réseau balisé du Département</strong> ({PLAN},{' '}
        <Producteur credit={DEPARTEMENT_ALLIER} />) est dessiné en fond, sans nom et sans
        compter dans le pourcentage de la zone, d’après la copie de janvier 2020 que Madada a
        obtenue du Département et publiée.
      </li>
      <li>
        Dans les Alpes-de-Haute-Provence, une <strong>sélection de 88 parcours du
        Département</strong> ({PLAN},{' '}
        <Producteur credit={DEPARTEMENT_ALPES_DE_HAUTE_PROVENCE} />) est dessinée en fond,
        sans leur nom et sans compter dans le pourcentage de la zone&nbsp;: le Département ne
        publie pas son réseau entier.
      </li>
      <li>
        Dans le Doubs, les <strong>sentiers inscrits par le Département</strong> ({PLAN},{' '}
        <Producteur credit={DEPARTEMENT_DOUBS} />) sont dessinés en fond, sans compter dans
        le pourcentage de la zone&nbsp;: ceux de quatre territoires et d’un réseau équestre, pas le département entier.
      </li>
      <li>
        En Eure-et-Loir, les <strong>chemins inscrits par les communes</strong> ({PLAN},{' '}
        <Producteur credit={DEPARTEMENT_EURE_ET_LOIR} />) sont dessinés en fond, sans
        compter dans le pourcentage de la zone&nbsp;: des chemins ruraux qui peuvent porter des
        circuits, pas un réseau balisé.
      </li>
      {TRONCONS_SANS_NOM.map(({ ou, credit, reseau, horsDuPlan }) => (
        <li key={credit.qui}>
          {ou}, le <strong>{reseau ?? 'réseau balisé du Département'}</strong> ({horsDuPlan ? '' : `${PLAN}, `}
          <Producteur credit={credit} />) est dessiné en fond, sans nom et sans compter dans
          le pourcentage de la zone.
        </li>
      ))}
    </>
  )
}
