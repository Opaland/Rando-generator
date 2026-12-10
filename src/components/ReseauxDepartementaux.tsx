import {
  DEPARTEMENT_AIN,
  DEPARTEMENT_ALLIER,
  DEPARTEMENT_GERS,
  DEPARTEMENT_HAUTE_GARONNE,
  DEPARTEMENT_LOIRET,
  DEPARTEMENT_HAUTE_SAVOIE,
  DEPARTEMENT_ISERE,
  DEPARTEMENT_PUY_DE_DOME,
  DEPARTEMENT_RHONE,
  DEPARTEMENT_SAVOIE,
} from '../lib/attribution.ts'

/**
 * Les PDIPR départementaux dans « Données et licences » (#87) : un par
 * département, dessinés en fond sans compter.
 *
 * Sortis de `DonneesEtLicences.tsx` le 09/11, quand le Rhône l'a porté à
 * 134 lignes pour un plafond de 120 — la même réponse qu'au 18/10 : un
 * sous-composant cohérent plutôt qu'un plafond relevé. Le lien, le nom et la
 * licence viennent du crédit de la carte (`lib/attribution.ts`) : écrits une
 * seconde fois ici, ils divergeraient (CLAUDE.md §4ter).
 */
interface CreditDepartemental {
  readonly qui: string
  readonly licence?: string
  readonly lien: string
}

function Producteur({ credit }: { credit: CreditDepartemental }) {
  return (
    <>
      ©&nbsp;
      <a href={credit.lien} target="_blank" rel="noreferrer">
        {credit.qui.replace("'", '’')}
      </a>
      {credit.licence ? `, ${credit.licence}` : ''}
    </>
  )
}

const PLAN = 'son plan des itinéraires de promenade et de randonnée'

/**
 * Les départements dont le réseau se dit par la même phrase : des tronçons
 * sans nom, sans compter. Une ligne par département plutôt qu'un `<li>`
 * recopié — la troisième copie avait porté le composant au-dessus de son
 * plafond (`plafondDesComposants.test.ts`, 08/12).
 */
const TRONCONS_SANS_NOM: readonly { ou: string; credit: CreditDepartemental }[] = [
  { ou: 'Dans le Rhône', credit: DEPARTEMENT_RHONE },
  { ou: 'En Haute-Savoie', credit: DEPARTEMENT_HAUTE_SAVOIE },
  { ou: 'En Savoie', credit: DEPARTEMENT_SAVOIE },
  { ou: 'En Haute-Garonne', credit: DEPARTEMENT_HAUTE_GARONNE },
  { ou: 'Dans le Gers', credit: DEPARTEMENT_GERS },
  { ou: 'Dans le Loiret', credit: DEPARTEMENT_LOIRET },
]

export function ReseauxDepartementaux() {
  return (
    <>
      <li>
        En Isère, le <strong>réseau balisé du Département</strong> ({PLAN},{' '}
        <Producteur credit={DEPARTEMENT_ISERE} />) est dessiné en fond, en
        gris&nbsp;: ses tronçons ne portent ni nom ni numéro, ils ne se suivent
        donc pas et ne comptent dans aucun pourcentage. Ceux de Grenoble-Alpes
        Métropole n’y sont pas&nbsp;: le jeu publié les place au large de
        l’Afrique.
      </li>
      <li>
        Dans l’Ain, les <strong>boucles du Département</strong> ({PLAN},{' '}
        <Producteur credit={DEPARTEMENT_AIN} />) sont dessinées en fond, de la
        même façon&nbsp;: elles portent un nom, mais une partie d’entre elles
        existe déjà dans OpenStreetMap, et elles ne comptent dans aucun
        pourcentage tant qu’on ne sait pas les distinguer.
      </li>
      <li>
        Dans le Puy-de-Dôme, les <strong>itinéraires du Département</strong> ({PLAN},{' '}
        <Producteur credit={DEPARTEMENT_PUY_DE_DOME} />) sont dessinés en fond
        comme les boucles de l’Ain, sans leur nom&nbsp;: la plupart existent
        déjà dans OpenStreetMap, et ils ne comptent dans aucun pourcentage.
      </li>
      <li>
        Dans l’Allier, le <strong>réseau balisé du Département</strong> ({PLAN},{' '}
        <Producteur credit={DEPARTEMENT_ALLIER} />) est dessiné en fond, sans nom et sans
        compter dans aucun pourcentage, d’après la copie de janvier 2020 que Madada a
        obtenue du Département et publiée.
      </li>
      {TRONCONS_SANS_NOM.map(({ ou, credit }) => (
        <li key={credit.qui}>
          {ou}, le <strong>réseau balisé du Département</strong> ({PLAN},{' '}
          <Producteur credit={credit} />) est dessiné en fond, sans nom et sans compter dans
          aucun pourcentage.
        </li>
      ))}
    </>
  )
}
