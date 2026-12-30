import { describe, it, expect, vi } from 'vitest'
import {
  ZONES,
  libelleDeZone,
  FEATURED_ROUTES,
  buildZoneQuery,
  buildRefQuery,
  buildAroundQuery,
  RAYON_AUTOUR_METERS,
  parseOverpassResponse,
  relationsPerdues,
  fetchOverpass,
  OverpassError,
  OVERPASS_MIRRORS,
  delaiDeReessai,
  estUnePageDErreurOverpass,
  type FetchLike,
} from '../../src/core/overpass.ts'
import pilatFixture from '../fixtures/overpass/pilat.json'

const FETCHED_AT = '2026-02-01T12:00:00Z'

describe('buildZoneQuery', () => {
  it('construit une requête admin_level=6 pour le Rhône + Métropole de Lyon', () => {
    const q = buildZoneQuery('rhone')
    expect(q).toContain('[out:json]')
    expect(q).toContain('[timeout:180]')
    expect(q).toContain('"admin_level"="6"')
    expect(q).toContain('"name"="Rhône"')
    expect(q).toContain('"name"="Métropole de Lyon"')
    expect(q).toContain(
      'relation["route"~"^(hiking|foot|walking|pilgrimage)$"](area.zone)',
    )
    expect(q).toContain('out meta geom;')
  })

  it('utilise boundary=protected_area pour le PNR du Pilat', () => {
    const q = buildZoneQuery('pilat')
    expect(q).toContain('"boundary"="protected_area"')
    expect(q).toContain('Pilat')
  })

  it('« Rhône, Loire et Pilat » réunit les trois zones', () => {
    const q = buildZoneQuery('trois')
    expect(q).toContain('"name"="Rhône"')
    expect(q).toContain('"name"="Loire"')
    expect(q).toContain('Pilat')
  })

  it('rejette une zone inconnue', () => {
    expect(() => buildZoneQuery('atlantide')).toThrow()
  })

  it('les zones proches restent en tête, suivies des départements AURA', () => {
    const proches = ZONES.filter((z) => z.group === 'proche').map((z) => z.id)
    expect(proches).toEqual(['rhone', 'loire', 'pilat', 'trois'])
    const aura = ZONES.filter((z) => z.group === 'aura').map((z) => z.id)
    // Les 12 départements de la région, moins Rhône et Loire déjà proposés.
    expect(aura).toHaveLength(10)
    expect(aura).toContain('isere')
    expect(aura).toContain('haute-savoie')
    expect(aura).not.toContain('rhone')
    expect(aura).not.toContain('loire')
  })

  it('chaque département AURA produit une requête admin_level=6 à son nom', () => {
    expect(buildZoneQuery('puy-de-dome')).toContain('"name"="Puy-de-Dôme"')
    expect(buildZoneQuery('ardeche')).toContain('"name"="Ardèche"')
    expect(buildZoneQuery('haute-savoie')).toContain('"name"="Haute-Savoie"')
  })

  /*
    La Meurthe-et-Moselle, le 19/11 : ajoutée pour son PDIPR, publié en
    Licence Ouverte (#682, décision de Cédric), dans le groupe du massif
    vosgien dont elle porte le sud-est. Sa limite OSM est la relation
    51856, `admin_level=6`, mesurée sur Nominatim avant d'écrire ce test.
  */
  it('propose la Meurthe-et-Moselle avec le massif vosgien, par sa limite départementale', () => {
    const zone = ZONES.find((z) => z.id === 'meurthe-et-moselle')
    expect(zone?.group).toBe('vosges')
    expect(zone?.label).toBe('Meurthe-et-Moselle')
    const q = buildZoneQuery('meurthe-et-moselle')
    expect(q).toContain('"name"="Meurthe-et-Moselle"')
    expect(q).toContain('"admin_level"="6"')
  })

  /*
    La Haute-Garonne, le 07/12 : le premier département hors
    d'Auvergne-Rhône-Alpes et du massif vosgien, ajouté pour son PDIPR (Licence Ouverte 2.0) quand
    Cédric a étendu la routine à toute la France (04/12). Sa limite OSM est la
    relation 7413, `admin_level=6`, mesurée sur Nominatim avant ce test.
  */
  it('propose la Haute-Garonne dans un groupe Occitanie, par sa limite départementale', () => {
    const zone = ZONES.find((z) => z.id === 'haute-garonne')
    expect(zone?.group).toBe('occitanie')
    expect(zone?.label).toBe('Haute-Garonne')
    const q = buildZoneQuery('haute-garonne')
    expect(q).toContain('"name"="Haute-Garonne"')
    expect(q).toContain('"admin_level"="6"')
  })

  /*
    Le Gers, le 08/12 : venu pour son PDIPR (Licence Ouverte 2.0), dans le
    groupe Occitanie ouvert par la Haute-Garonne. Sa limite OSM est la
    relation 7422, `admin_level=6`, mesurée sur Nominatim avant ce test.
  */
  it('propose le Gers dans le groupe Occitanie, par sa limite départementale', () => {
    const zone = ZONES.find((z) => z.id === 'gers')
    expect(zone?.group).toBe('occitanie')
    expect(zone?.label).toBe('Gers')
    const q = buildZoneQuery('gers')
    expect(q).toContain('"name"="Gers"')
    expect(q).toContain('"admin_level"="6"')
  })

  /*
    Le Loiret, le 10/12 : venu pour son PDIPR (Licence Ouverte 2.0), il ouvre
    un groupe Centre-Val de Loire. Sa limite OSM est la relation 7440,
    `admin_level=6`, mesurée sur Nominatim avant ce test.
  */
  it('propose le Loiret dans un groupe Centre-Val de Loire, par sa limite départementale', () => {
    const zone = ZONES.find((z) => z.id === 'loiret')
    expect(zone?.group).toBe('centre-val-de-loire')
    expect(zone?.label).toBe('Loiret')
    const q = buildZoneQuery('loiret')
    expect(q).toContain('"name"="Loiret"')
    expect(q).toContain('"admin_level"="6"')
  })

  /*
    Les Alpes-de-Haute-Provence, le 10/12 : venues pour les parcours du
    PDIPR (Licence Ouverte 2.0), elles ouvrent un groupe
    Provence-Alpes-Côte d'Azur. Leur limite OSM est la relation 7380,
    `admin_level=6`, mesurée sur Nominatim avant ce test.
  */
  it('propose les Alpes-de-Haute-Provence dans un groupe Provence-Alpes-Côte d’Azur', () => {
    const zone = ZONES.find((z) => z.id === 'alpes-de-haute-provence')
    expect(zone?.group).toBe('paca')
    expect(zone?.label).toBe('Alpes-de-Haute-Provence')
    const q = buildZoneQuery('alpes-de-haute-provence')
    expect(q).toContain('"name"="Alpes-de-Haute-Provence"')
    expect(q).toContain('"admin_level"="6"')
  })

  /*
    Le Doubs, le 11/12 : venu pour les sentiers inscrits à son PDIPR (ODbL),
    il ouvre un groupe Bourgogne-Franche-Comté. Sa limite OSM est la relation
    7462, `admin_level=6`, mesurée sur Nominatim avant ce test.
  */
  it('propose le Doubs dans un groupe Bourgogne-Franche-Comté', () => {
    const zone = ZONES.find((z) => z.id === 'doubs')
    expect(zone?.group).toBe('bourgogne-franche-comte')
    expect(zone?.label).toBe('Doubs')
    const q = buildZoneQuery('doubs')
    expect(q).toContain('"name"="Doubs"')
    expect(q).toContain('"admin_level"="6"')
  })

  /*
    L'Eure-et-Loir, le 14/12 : venu pour son PDIPR (Licence Ouverte 2.0), il
    rejoint le Loiret dans le groupe Centre-Val de Loire. Sa limite OSM est
    la relation 7374, `admin_level=6`, mesurée sur Nominatim avant ce test.
  */
  it('propose l’Eure-et-Loir dans le groupe Centre-Val de Loire', () => {
    const zone = ZONES.find((z) => z.id === 'eure-et-loir')
    expect(zone?.group).toBe('centre-val-de-loire')
    expect(zone?.label).toBe('Eure-et-Loir')
    const q = buildZoneQuery('eure-et-loir')
    expect(q).toContain('"name"="Eure-et-Loir"')
    expect(q).toContain('"admin_level"="6"')
  })

  /*
    Les Hauts-de-Seine, le 15/12 : venus pour leur PDIPR (Licence Ouverte
    1.0), ils ouvrent un groupe Île-de-France. Leur limite OSM est la
    relation 7449, `admin_level=6`, mesurée sur Nominatim avant ce test.
  */
  it('propose les Hauts-de-Seine dans un groupe Île-de-France', () => {
    const zone = ZONES.find((z) => z.id === 'hauts-de-seine')
    expect(zone?.group).toBe('ile-de-france')
    expect(zone?.label).toBe('Hauts-de-Seine')
    const q = buildZoneQuery('hauts-de-seine')
    expect(q).toContain('"name"="Hauts-de-Seine"')
    expect(q).toContain('"admin_level"="6"')
  })

  /*
    Le Gard, le 16/12 : venu pour son PDIPR (Licence Ouverte 2.0), il rejoint
    la Haute-Garonne et le Gers dans le groupe Occitanie. Sa limite OSM est
    la relation 7461, `admin_level=6`, mesurée sur Nominatim avant ce test.
  */
  it('propose le Gard dans le groupe Occitanie', () => {
    const zone = ZONES.find((z) => z.id === 'gard')
    expect(zone?.group).toBe('occitanie')
    expect(zone?.label).toBe('Gard')
    const q = buildZoneQuery('gard')
    expect(q).toContain('"name"="Gard"')
    expect(q).toContain('"admin_level"="6"')
  })

  /*
    La Dordogne, le 21/12 : venue pour son PDIPR (Licence Ouverte 2.0), elle
    ouvre un groupe Nouvelle-Aquitaine. Sa limite OSM est la relation 7375,
    mesurée sur Nominatim avant ce test.
  */
  it('propose la Dordogne dans un groupe Nouvelle-Aquitaine', () => {
    const zone = ZONES.find((z) => z.id === 'dordogne')
    expect(zone?.group).toBe('nouvelle-aquitaine')
    expect(zone?.label).toBe('Dordogne')
    const q = buildZoneQuery('dordogne')
    expect(q).toContain('"name"="Dordogne"')
    expect(q).toContain('"admin_level"="6"')
  })

  /*
    Les Côtes-d'Armor, le 22/12 : venues pour leur PDIPR (Licence Ouverte
    2.0), elles ouvrent un groupe Bretagne. Leur limite OSM est la relation
    7398, mesurée sur Nominatim avant ce test — son nom porte une apostrophe.
  */
  it('propose les Côtes-d’Armor dans un groupe Bretagne', () => {
    const zone = ZONES.find((z) => z.id === 'cotes-d-armor')
    expect(zone?.group).toBe('bretagne')
    expect(zone?.label).toBe('Côtes-d’Armor')
    const q = buildZoneQuery('cotes-d-armor')
    expect(q).toContain(`"name"="Côtes-d'Armor"`)
    expect(q).toContain('"admin_level"="6"')
  })

  /* La Loire-Atlantique, le 27/12 : une région neuve dans la liste. */
  it('propose la Loire-Atlantique dans le groupe Pays de la Loire', () => {
    const zone = ZONES.find((z) => z.id === 'loire-atlantique')
    expect(zone?.group).toBe('pays-de-la-loire')
    expect(zone?.label).toBe('Loire-Atlantique')
    const q = buildZoneQuery('loire-atlantique')
    expect(q).toContain('"name"="Loire-Atlantique"')
    expect(q).toContain('"admin_level"="6"')
  })

  /* Le Finistère, le 25/12 : relation 102430, mesurée sur Nominatim. */
  it('propose le Finistère dans le groupe Bretagne', () => {
    const zone = ZONES.find((z) => z.id === 'finistere')
    expect(zone?.group).toBe('bretagne')
    expect(zone?.label).toBe('Finistère')
    const q = buildZoneQuery('finistere')
    expect(q).toContain('"name"="Finistère"')
    expect(q).toContain('"admin_level"="6"')
  })

  /* Le Pas-de-Calais, le 26/12 : relation 7394, mesurée sur Nominatim. */
  it('propose le Pas-de-Calais dans un groupe Hauts-de-France', () => {
    const zone = ZONES.find((z) => z.id === 'pas-de-calais')
    expect(zone?.group).toBe('hauts-de-france')
    expect(zone?.label).toBe('Pas-de-Calais')
    const q = buildZoneQuery('pas-de-calais')
    expect(q).toContain('"name"="Pas-de-Calais"')
    expect(q).toContain('"admin_level"="6"')
  })

  /* Charente, le 28/12. */
  it('propose Charente dans son groupe de région', () => {
    const zone = ZONES.find((z) => z.id === 'charente')
    expect(zone?.group).toBe('nouvelle-aquitaine')
    expect(zone?.label).toBe('Charente')
    const q = buildZoneQuery('charente')
    expect(q).toContain('"name"="Charente"')
    expect(q).toContain('"admin_level"="6"')
  })

  /* Hérault, le 28/12. */
  it('propose Hérault dans son groupe de région', () => {
    const zone = ZONES.find((z) => z.id === 'herault')
    expect(zone?.group).toBe('occitanie')
    expect(zone?.label).toBe('Hérault')
    const q = buildZoneQuery('herault')
    expect(q).toContain('"name"="Hérault"')
    expect(q).toContain('"admin_level"="6"')
  })

  /* Indre-et-Loire, le 28/12. */
  it('propose Indre-et-Loire dans son groupe de région', () => {
    const zone = ZONES.find((z) => z.id === 'indre-et-loire')
    expect(zone?.group).toBe('centre-val-de-loire')
    expect(zone?.label).toBe('Indre-et-Loire')
    const q = buildZoneQuery('indre-et-loire')
    expect(q).toContain('"name"="Indre-et-Loire"')
    expect(q).toContain('"admin_level"="6"')
  })

  /* Maine-et-Loire, le 28/12. */
  it('propose Maine-et-Loire dans son groupe de région', () => {
    const zone = ZONES.find((z) => z.id === 'maine-et-loire')
    expect(zone?.group).toBe('pays-de-la-loire')
    expect(zone?.label).toBe('Maine-et-Loire')
    const q = buildZoneQuery('maine-et-loire')
    expect(q).toContain('"name"="Maine-et-Loire"')
    expect(q).toContain('"admin_level"="6"')
  })

  /* Pyrénées-Atlantiques, le 29/12. */
  it('propose Pyrénées-Atlantiques dans son groupe de région', () => {
    const zone = ZONES.find((z) => z.id === 'pyrenees-atlantiques')
    expect(zone?.group).toBe('nouvelle-aquitaine')
    expect(zone?.label).toBe('Pyrénées-Atlantiques')
    const q = buildZoneQuery('pyrenees-atlantiques')
    expect(q).toContain('"name"="Pyrénées-Atlantiques"')
    expect(q).toContain('"admin_level"="6"')
  })

  /* Loir-et-Cher, le 29/12. */
  it('propose Loir-et-Cher dans son groupe de région', () => {
    const zone = ZONES.find((z) => z.id === 'loir-et-cher')
    expect(zone?.group).toBe('centre-val-de-loire')
    expect(zone?.label).toBe('Loir-et-Cher')
    const q = buildZoneQuery('loir-et-cher')
    expect(q).toContain('"name"="Loir-et-Cher"')
    expect(q).toContain('"admin_level"="6"')
  })

  /* La Saône-et-Loire, le 30/12. */
  it('propose la Saône-et-Loire dans son groupe de région', () => {
    const zone = ZONES.find((z) => z.id === 'saone-et-loire')
    expect(zone?.group).toBe('bourgogne-franche-comte')
    expect(zone?.label).toBe('Saône-et-Loire')
    const q = buildZoneQuery('saone-et-loire')
    expect(q).toContain('"name"="Saône-et-Loire"')
    expect(q).toContain('"admin_level"="6"')
  })

  /* Le Calvados, le 30/12 : première zone de Normandie. */
  it('propose le Calvados dans son groupe de région', () => {
    const zone = ZONES.find((z) => z.id === 'calvados')
    expect(zone?.group).toBe('normandie')
    expect(zone?.label).toBe('Calvados')
    const q = buildZoneQuery('calvados')
    expect(q).toContain('"name"="Calvados"')
    expect(q).toContain('"admin_level"="6"')
  })

  it('les identifiants de zone sont uniques', () => {
    const ids = ZONES.map((z) => z.id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  /**
   * Nouvelle-Calédonie (#505) : une collectivité sui generis, sans
   * département — `admin_level=3`, pas 6 comme le reste de `ZONES`, ni 4.
   * Mesuré le 07/09 sur la relation OSM 3407643 : interroger le niveau 4
   * rend un résultat vide qui se lit à tort comme « rien n'est mappé ici »
   * (CLAUDE.md §1bis, une réponse vide indiscernable d'une vraie absence).
   */
  it('la Nouvelle-Calédonie est une zone à admin_level=3, sans découpage départemental (#505)', () => {
    const q = buildZoneQuery('nouvelle-caledonie')
    expect(q).toContain('"admin_level"="3"')
    expect(q).toContain('"name"="Nouvelle-Calédonie"')
    const zone = ZONES.find((z) => z.id === 'nouvelle-caledonie')
    expect(zone?.group).toBe('outre-mer')
  })

  // #1116 : au niveau 6, la Martinique et la Guyane ne rendent rien ; au
  // niveau 3, la limite est celle de la mer territoriale.
  it.each([
    ['guadeloupe', 'Guadeloupe', 'outre-mer'],
    ['martinique', 'Martinique', 'outre-mer'],
    ['guyane', 'Guyane', 'outre-mer'],
    ['la-reunion', 'La Réunion', 'outre-mer'],
    ['mayotte', 'Mayotte', 'outre-mer'],
    ['corse', 'Corse', 'corse'],
  ])('propose %s, par sa limite de niveau 4', (id, nom, groupe) => {
    const zone = ZONES.find((z) => z.id === id)
    expect(zone?.label).toBe(nom)
    expect(zone?.group).toBe(groupe)
    const q = buildZoneQuery(id)
    expect(q).toContain(`"admin_level"="4"]["name"="${nom}"]`)
  })
})

describe('FEATURED_ROUTES', () => {
  it('propose des grands itinéraires chargeables par leur ref', () => {
    const refs = FEATURED_ROUTES.map((r) => r.ref)
    expect(refs).toContain('GR 65') // Saint-Jacques, voie du Puy
    expect(refs).toContain('GR 70') // Stevenson
    expect(new Set(refs).size).toBe(refs.length)
  })

  it('chaque ref mise en avant produit une requête France entière valide', () => {
    for (const route of FEATURED_ROUTES) {
      const q = buildRefQuery(route.ref)
      expect(q).toContain('["ISO3166-1"="FR"]')
      expect(q).toContain('out meta geom;')
    }
  })
})

describe('buildRefQuery', () => {
  it('cherche le ref avec espace optionnel, insensible à la casse', () => {
    const q = buildRefQuery('GR 20')
    expect(q).toContain('"route"~"^(hiking|foot|walking|pilgrimage)$"')
    expect(q).toContain('GR ?20')
    expect(q).toContain(',i]')
  })

  /*
    Parcours de Yann (26/12) : « GR34 », tapé sans espace, attendait 48 s
    pour rendre « aucun itinéraire ». L'espace saisi était optionnel dans la
    requête ; l'espace **omis** ne l'était pas, et OpenStreetMap écrit
    « GR 34 ». Le motif est rejoué comme Overpass le lirait, plutôt que
    comparé à une orthographe.
  */
  it.each(['GR34', 'gr34', 'GR 34', 'GR  34'])(
    '« %s » trouve la ref « GR 34 » comme la ref « GR34 »',
    (saisie) => {
      const motif = /\["ref"~"(.*)",i\]/.exec(buildRefQuery(saisie))?.[1]
      expect(motif).toBeDefined()
      const regex = new RegExp(motif as string, 'i')
      expect(regex.test('GR 34')).toBe(true)
      expect(regex.test('GR34')).toBe(true)
      // Et rien d'autre : ni un voisin, ni une variante.
      expect(regex.test('GR 341')).toBe(false)
      expect(regex.test('GR 3')).toBe(false)
      expect(regex.test('GR 34A')).toBe(false)
    },
  )

  it('ne desserre que la frontière lettre-chiffre : « E4 » trouve « E 4 », « 34A » reste « 34A »', () => {
    const motifDe = (saisie: string) =>
      new RegExp(/\["ref"~"(.*)",i\]/.exec(buildRefQuery(saisie))?.[1] as string, 'i')
    expect(motifDe('E4').test('E 4')).toBe(true)
    expect(motifDe('GR34A').test('GR 34A')).toBe(true)
    expect(motifDe('GR34A').test('GR 34 A')).toBe(false)
    expect(motifDe('GRP').test('GR P')).toBe(false)
  })

  it('inclut route=pilgrimage : certains chemins de Saint-Jacques y sont tagués', () => {
    expect(buildRefQuery('GR 65')).toContain('pilgrimage')
    expect(buildZoneQuery('rhone')).toContain('pilgrimage')
  })

  it('les requêtes de zone incluent les itinéraires route=foot (cartoguides)', () => {
    // Les boucles départementales/métropolitaines sont souvent route=foot.
    for (const zoneId of ['rhone', 'loire', 'pilat', 'trois']) {
      expect(buildZoneQuery(zoneId)).toContain('foot')
    }
  })

  it('échappe les caractères spéciaux de regex', () => {
    const q = buildRefQuery('GR 20 (Nord)')
    expect(q).toContain('\\\\(Nord\\\\)')
  })
})

/**
 * Deux couches d'échappement se superposent dans un filtre Overpass, et les
 * confondre était le défaut de l'issue #164 : la ref est une expression
 * régulière (couche interne), elle-même écrite entre guillemets en Overpass
 * QL (couche externe).
 *
 * Plutôt que de vérifier l'orthographe des antislashs — ce qui ne prouve
 * rien — on refait le trajet d'Overpass : on retire la couche QL comme son
 * analyseur le fait, on compile l'expression obtenue, et on regarde ce
 * qu'elle reconnaît.
 */
function regexVueParOverpass(query: string): RegExp {
  const filtre = /\["ref"~"((?:[^"\\]|\\.)*)",i\]/.exec(query)
  if (!filtre) {
    throw new Error(
      `Overpass ne saurait pas lire ce filtre de ref : ${query}`,
    )
  }
  // Overpass QL : `\"` vaut un guillemet, `\\` vaut un antislash.
  return new RegExp(filtre[1]!.replace(/\\(.)/g, '$1'))
}

describe('buildRefQuery — échappement Overpass QL (issue #164)', () => {
  it('ne laisse pas un guillemet fermer la chaîne QL', () => {
    // Le guillemet n'est pas un métacaractère de regex : il n'était pas
    // échappé, et fermait la chaîne QL au milieu du filtre.
    const q = buildRefQuery('GR"5')
    expect(regexVueParOverpass(q).test('GR"5')).toBe(true)
  })

  it('transmet un antislash comme un antislash', () => {
    // Deux couches à traverser : la regex le double, QL redouble le tout.
    const q = buildRefQuery('GR\\5')
    expect(regexVueParOverpass(q).test('GR\\5')).toBe(true)
  })

  it('tient les deux ensemble', () => {
    const q = buildRefQuery('GR"\\5')
    expect(regexVueParOverpass(q).test('GR"\\5')).toBe(true)
  })

  it('ne laisse pas une ref ajouter un filtre à la requête', () => {
    // La charge de l'audit. Il n'y a ici ni serveur, ni secret, ni autre
    // utilisateur : ce n'est pas une faille, c'est une entrée mal échappée.
    const charge = 'GR"]["name"~"pwn'
    const q = buildRefQuery(charge)
    // Un seul filtre de ref, écrit quatre fois à l'identique depuis #912
    // (les itinéraires, deux rangs de mères, la souche hors zone), et il
    // reconnaît la charge à la lettre.
    const filtres = q.match(/\["ref"~.*?",i\]/g) ?? []
    expect(filtres).toHaveLength(4)
    expect(new Set(filtres).size).toBe(1)
    expect(q).not.toContain('["name"~')
    expect(regexVueParOverpass(q).test(charge)).toBe(true)
  })

  it('n’abîme pas le cas courant', () => {
    const regex = regexVueParOverpass(buildRefQuery('GR 20 (Nord)'))
    expect(regex.test('GR 20 (Nord)')).toBe(true)
    // L'espace reste optionnel : « GR20 » trouve « GR 20 ».
    expect(regex.test('GR20 (Nord)')).toBe(true)
    expect(regex.test('GR 21 (Nord)')).toBe(false)
  })

  it('ancre toujours la recherche sur la ref entière', () => {
    const regex = regexVueParOverpass(buildRefQuery('GR 7'))
    expect(regex.test('GR 7')).toBe(true)
    expect(regex.test('GR 70')).toBe(false)
    expect(regex.test('VGR 7')).toBe(false)
  })
})

describe('parseOverpassResponse', () => {
  const itineraries = parseOverpassResponse(pilatFixture, FETCHED_AT)

  it('retourne les relations exploitables, sans celles dépourvues de géométrie', () => {
    expect(itineraries.map((i) => i.osmRelationId)).toEqual([1001, 1002, 1003])
  })

  it('extrait ref, nom et réseau (tags puis repli sur ref)', () => {
    const [gr, pr, grp] = itineraries
    expect(gr!.ref).toBe('GR 7')
    expect(gr!.network).toBe('GR')
    expect(pr!.ref).toBeNull()
    expect(pr!.name).toBe('Sentier des Crêtes')
    expect(pr!.network).toBe('PR')
    expect(grp!.network).toBe('GRP')
  })

  it('convertit la géométrie en [lon, lat]', () => {
    const gr = itineraries[0]!
    expect(gr.ways[0]!.coords[0]).toEqual([4.5, 45.4])
  })

  it('déduplique les ways répétés dans une même relation', () => {
    const gr = itineraries[0]!
    expect(gr.ways.map((w) => w.osmWayId)).toEqual([100, 101, 200])
  })

  it('ignore les membres nœuds et les ways sans géométrie', () => {
    const gr = itineraries[0]!
    expect(gr.ways.some((w) => w.osmWayId === 999)).toBe(false)
  })

  it('calcule totalMeters en comptant chaque way une fois', () => {
    const gr = itineraries[0]!
    // 3 ways horizontaux de 0.01° de lon à 45.4° ≈ 3 × 780 m.
    expect(gr.totalMeters).toBeGreaterThan(2300)
    expect(gr.totalMeters).toBeLessThan(2400)
  })

  it('horodate les itinéraires avec fetchedAt', () => {
    expect(itineraries[0]!.fetchedAt).toBe(FETCHED_AT)
  })

  it('ignore les éléments qui ne sont pas des relations et les relations sans membres ni tags', () => {
    const res = parseOverpassResponse(
      {
        elements: [
          { type: 'way', id: 1 },
          { type: 'relation', id: 2 },
          {
            type: 'relation',
            id: 3,
            members: [
              {
                type: 'way',
                ref: 30,
                geometry: [
                  { lat: 45.4, lon: 4.5 },
                  { lat: 45.4, lon: 4.51 },
                ],
              },
            ],
          },
        ],
      },
      FETCHED_AT,
    )
    expect(res.map((i) => i.osmRelationId)).toEqual([3])
    expect(res[0]!.ref).toBeNull()
    // Une relation sans le moindre tag ne déclare aucun réseau : elle ressort
    // `INCONNU`, et non `PR` (issue #284). C'est le cas le plus pur du
    // défaut — l'application n'avait strictement rien lu, et affirmait
    // pourtant « Promenade et Randonnée, circuit local balisé ».
    expect(res[0]!.network).toBe('INCONNU')
  })
})

describe('fraîcheur amont (out meta)', () => {
  it('demande les métadonnées dans les deux requêtes', () => {
    // Sans `meta`, Overpass ne renvoie pas la date de dernière modification :
    // impossible de dire si un tracé date de 2013 ou de la semaine dernière.
    expect(buildZoneQuery('pilat')).toContain('out meta geom;')
    expect(buildRefQuery('GR 7')).toContain('out meta geom;')
  })

  it('retient la date de dernière modification de la relation', () => {
    const data = {
      elements: [
        {
          type: 'relation',
          id: 1,
          timestamp: '2019-04-02T08:15:00Z',
          tags: { route: 'hiking', network: 'nwn', ref: 'GR 7' },
          members: [
            {
              type: 'way',
              ref: 10,
              geometry: [
                { lat: 45.4, lon: 4.5 },
                { lat: 45.41, lon: 4.5 },
              ],
            },
          ],
        },
      ],
    }
    const [itin] = parseOverpassResponse(data, FETCHED_AT)
    expect(itin?.osmUpdatedAt).toBe('2019-04-02T08:15:00Z')
  })

  it('se passe de la date quand Overpass ne la donne pas', () => {
    // Les miroirs ne répondent pas tous pareil, et le cache d'hier a été
    // écrit sans elle : son absence ne doit rien casser. Le jeu d'essai ne
    // date que sa première relation, exprès.
    const sansDate = parseOverpassResponse(pilatFixture, FETCHED_AT).filter(
      (i) => i.osmRelationId !== 1001,
    )
    expect(sansDate.length).toBeGreaterThan(0)
    expect(sansDate.every((i) => i.osmUpdatedAt === null)).toBe(true)
  })
})

describe('fetchOverpass', () => {
  const okResponse = () =>
    new Response(JSON.stringify(pilatFixture), { status: 200 })

  it('interroge le premier miroir et parse la réponse', async () => {
    const fetchFn = vi.fn().mockResolvedValue(okResponse())
    const data = await fetchOverpass('QUERY', { fetchFn })
    expect(fetchFn).toHaveBeenCalledTimes(1)
    expect(fetchFn.mock.calls[0]![0]).toBe(OVERPASS_MIRRORS[0])
    // Rattaché au fixture plutôt qu'au nombre 4 : ces tests éprouvent le
    // transport, pas la taille du jeu d'essai. Le nombre codé en dur les a
    // fait tomber tous les quatre le jour où le fixture a gagné des chemins
    // tagués (issue #179), pour un défaut qui n'existait pas.
    expect((data as { elements: unknown[] }).elements).toHaveLength(
      pilatFixture.elements.length,
    )
  })

  it('bascule sur le second miroir si le premier échoue (réseau)', async () => {
    const fetchFn = vi
      .fn()
      .mockRejectedValueOnce(new TypeError('failed to fetch'))
      .mockResolvedValueOnce(okResponse())
    const data = await fetchOverpass('QUERY', { fetchFn })
    expect(fetchFn).toHaveBeenCalledTimes(2)
    expect(fetchFn.mock.calls[1]![0]).toBe(OVERPASS_MIRRORS[1])
    expect(data).toBeTruthy()
  })

  describe('quand tous les miroirs limitent (issue #319)', () => {
    /*
      Constat de Cédric le 25/08, en cliquant sur la Moselle :

          POST https://overpass-api.de/api/interpreter 429 (Too Many Requests)

      et à l'écran : « Impossible de joindre les serveurs… ils sont
      **peut-être** surchargés ».

      Le serveur a répondu, et précisément. Dire « impossible de joindre »
      envoie quelqu'un chercher son réseau alors que le problème est chez
      nous ; dire « peut-être » d'une chose qu'on nous a écrite en toutes
      lettres, c'est deviner à côté d'une information exacte.

      C'est la famille de #283 dans l'autre sens : là, un échec passait pour
      une zone vide ; ici, une réponse précise passe pour une absence de
      réponse.
    */
    const limite = (entetes?: Record<string, string>) =>
      new Response('rate limited', {
        status: 429,
        ...(entetes ? { headers: entetes } : {}),
      })

    /*
      `catch` rendrait une union `OverpassResponse | Error` : le type dirait
      « peut-être une réponse » là où le test affirme un rejet. Ce `throw`
      final est ce qui fait la différence — un test qui lit un message
      d'erreur sans avoir prouvé qu'il y a eu erreur ne prouve rien (§1bis).
    */
    const erreurDe = async (fetchFn: FetchLike): Promise<Error> => {
      try {
        await fetchOverpass('QUERY', { fetchFn })
      } catch (e) {
        return e as Error
      }
      throw new Error('attendu : un rejet, obtenu une réponse')
    }

    it('dit que c’est une limite de requêtes, pas un serveur injoignable', async () => {
      const fetchFn = vi.fn().mockResolvedValue(limite())
      await expect(fetchOverpass('QUERY', { fetchFn })).rejects.toThrow(
        /limit\w* le nombre de requêtes|trop de requêtes/i,
      )
      const erreur = await erreurDe(fetchFn)
      expect(erreur.message).not.toMatch(/impossible de joindre/i)
      expect(erreur.message).not.toMatch(/peut-être/i)
    })

    it('rend le délai que le serveur donne, plutôt qu’une estimation', async () => {
      const fetchFn = vi.fn().mockResolvedValue(limite({ 'Retry-After': '42' }))
      const erreur = await erreurDe(fetchFn)
      expect(erreur.message).toContain('42')
      expect(erreur.message).not.toMatch(/quelques minutes/i)
    })

    it('ne promet aucun délai quand le serveur n’en donne pas', async () => {
      // `Retry-After` est facultatif. Inventer « 30 secondes » serait poser
      // un nombre que personne n'a mesuré (CLAUDE.md §2) — et se tromper
      // dans le sens qui retape sur un serveur qui vient de dire non.
      const fetchFn = vi.fn().mockResolvedValue(limite())
      const erreur = await erreurDe(fetchFn)
      expect(erreur.message).not.toMatch(/\d+\s*(secondes?|minutes?)/i)
    })

    it('écrit le délai en minutes quand il dépasse une minute', async () => {
      // Présentation, pas calcul (§2) : « 120 secondes » se lit mal, et
      // `Math.ceil` fait annoncer un peu plus plutôt qu'un peu moins.
      const enMinutes = async (entete: string) =>
        (
          await erreurDe(
            vi.fn().mockResolvedValue(limite({ 'Retry-After': entete })),
          )
        ).message
      expect(await enMinutes('60')).toContain('1 minute')
      expect(await enMinutes('120')).toContain('2 minutes')
      expect(await enMinutes('61')).toContain('2 minutes')
    })

    it('ignore un Retry-After qui n’est pas un nombre de secondes', () => {
      /*
        La RFC 9110 autorise aussi une date HTTP. La comparer à l'horloge du
        navigateur rendrait un délai faux dès que celle-ci dérive — et une
        horloge en avance rendrait un délai négatif. Ne rien dire est exact.
      */
      expect(delaiDeReessai('Wed, 21 Oct 2026 07:28:00 GMT')).toBeNull()
      expect(delaiDeReessai(null)).toBeNull()
      expect(delaiDeReessai('0')).toBeNull()
      expect(delaiDeReessai(' 42 ')).toBe(42)
    })

    it('laisse la main à un miroir qui répond, comme avant', async () => {
      // La limite d'un miroir n'est pas celle de l'autre : le repli reste la
      // première réponse, et l'erreur la dernière.
      const fetchFn = vi
        .fn()
        .mockResolvedValueOnce(limite())
        .mockResolvedValueOnce(okResponse())
      const data = await fetchOverpass('QUERY', { fetchFn })
      expect(data).toBeTruthy()
      expect(fetchFn).toHaveBeenCalledTimes(2)
    })
  })

  it('bascule aussi sur réponse HTTP non-200', async () => {
    const fetchFn = vi
      .fn()
      .mockResolvedValueOnce(new Response('rate limited', { status: 429 }))
      .mockResolvedValueOnce(okResponse())
    await fetchOverpass('QUERY', { fetchFn })
    expect(fetchFn).toHaveBeenCalledTimes(2)
  })

  /**
   * Overpass ne signale pas ses échecs par un code HTTP : quand une requête
   * dépasse son délai ou sa mémoire, il répond **200** avec un corps JSON
   * parfaitement formé — `elements: []` — et le motif dans `remark`.
   *
   * Le code ne lisait pas `remark`. Une réponse d'échec passait donc pour un
   * succès vide, et l'application affirmait « Aucun itinéraire balisé trouvé
   * dans cette zone sur OpenStreetMap » — c'est-à-dire le contraire de la
   * vérité, sur des départements qui en comptent des milliers.
   */
  const remarkResponse = (remark: string, elements: unknown[] = []) =>
    new Response(JSON.stringify({ version: 0.6, elements, remark }), {
      status: 200,
    })

  it('ne prend pas un échec Overpass en 200 pour une zone vide', async () => {
    const fetchFn = vi
      .fn()
      .mockResolvedValueOnce(
        remarkResponse(
          'runtime error: Query timed out in "query" at line 3 after 180 seconds.',
        ),
      )
      .mockResolvedValueOnce(okResponse())
    const data = await fetchOverpass('QUERY', { fetchFn })
    expect(
      fetchFn,
      'un miroir qui a échoué en 200 doit laisser la place au suivant',
    ).toHaveBeenCalledTimes(2)
    expect((data as { elements: unknown[] }).elements).toHaveLength(
      pilatFixture.elements.length,
    )
  })

  /*
    L'image inverse de #283, et elle n'était gardée par rien.

    Une zone qui n'a réellement aucun sentier balisé rend un 200 parfaitement
    formé : `elements: []`, **et pas de `remark`**. C'est une réponse, pas un
    échec. La confondre avec un miroir en panne enverrait chercher un second
    miroir, puis un troisième, pour finir sur « les serveurs sont
    injoignables » — sur une zone qui a répondu du premier coup.

    Trouvé par la vague de mutation du 30/08 : `data.remark !== undefined`
    remplacé par `true` survivait aux soixante-neuf tests du fichier. La
    moitié qui compte de cette condition n'était éprouvée dans aucun sens.
  */
  it('ne prend pas une zone honnêtement vide pour un miroir en panne', async () => {
    const videEtHonnete = () =>
      new Response(JSON.stringify({ version: 0.6, elements: [] }), {
        status: 200,
      })
    const fetchFn = vi.fn().mockResolvedValue(videEtHonnete())
    const data = await fetchOverpass('QUERY', { fetchFn })
    expect(
      fetchFn,
      'un miroir qui répond « rien ici » a répondu : on ne redemande pas',
    ).toHaveBeenCalledTimes(1)
    expect((data as { elements: unknown[] }).elements).toHaveLength(0)
  })

  /*
    Ce que ce test garde, et ce qu'il ne peut pas garder.

    Il garde le comportement : un corps qui n'a pas la forme attendue ne doit
    pas être cru, et le miroir suivant doit être essayé. `null`, une chaîne,
    un tableau, un `elements` qui n'en est pas un.

    Il **ne tue pas** les mutants de `isOverpassResponse` que la vague du
    30/08 a signalés, et j'ai vérifié pourquoi plutôt que de le supposer :
    retirer `data !== null` fait lever `null.elements`, et retirer
    `typeof data === 'object'` laisse `Array.isArray(undefined)` rendre faux.
    Dans les deux cas le miroir suivant est essayé — parce que le `try/catch`
    de `fetchOverpass` rend « rendre faux » et « lever » indiscernables. Son
    propre commentaire le dit : « miroir injoignable ou réponse illisible ».

    Ces mutants sont donc **équivalents au comportement observable**. Les
    tuer demanderait d'exporter une fonction privée pour elle seule, c'est-à-
    dire de chasser le score — ce que le §6bis nomme comme la mauvaise
    réaction à une vague.
  */
  it('écarte une réponse qui n’a pas la forme attendue, sans la croire', async () => {
    for (const corps of ['null', '"texte"', '[]', '{"elements":"pas un tableau"}']) {
      const fetchFn = vi
        .fn()
        .mockResolvedValueOnce(new Response(corps, { status: 200 }))
        .mockResolvedValueOnce(okResponse())
      const data = await fetchOverpass('QUERY', { fetchFn })
      expect(
        fetchFn,
        `corps « ${corps} » : le miroir suivant doit être essayé`,
      ).toHaveBeenCalledTimes(2)
      expect((data as { elements: unknown[] }).elements).toHaveLength(
        pilatFixture.elements.length,
      )
    }
  })

  it('rapporte le motif d’Overpass quand tous les miroirs échouent ainsi', async () => {
    const fetchFn = vi
      .fn()
      .mockResolvedValue(
        remarkResponse(
          'runtime error: Query run out of memory in "query" at line 3 using about 2048 MB of RAM.',
        ),
      )
    const erreur: unknown = await fetchOverpass('QUERY', { fetchFn }).catch(
      (e: unknown) => e,
    )
    expect(erreur).toBeInstanceOf(OverpassError)
    // Le motif brut est en anglais et parle de RAM : il n'a pas sa place à
    // l'écran tel quel. Ce que la personne doit lire, c'est que la zone est
    // trop vaste — et quoi faire à la place.
    expect((erreur as Error).message).toMatch(/trop (vaste|grande)/i)
    expect((erreur as Error).message).not.toMatch(/runtime error/)
  })

  /**
   * Un `remark` accompagné de données est un résultat **partiel**, pas un
   * échec : Overpass a rendu ce qu'il a pu. On garde les données — mieux vaut
   * une zone incomplète que pas de zone — mais on ne fait pas semblant
   * qu'elle est complète.
   */
  it('garde un résultat partiel, et le signale', async () => {
    const fetchFn = vi
      .fn()
      .mockResolvedValue(
        remarkResponse('Please note: ...', pilatFixture.elements),
      )
    const data = await fetchOverpass('QUERY', { fetchFn })
    expect(fetchFn).toHaveBeenCalledTimes(1)
    expect((data as { elements: unknown[] }).elements).toHaveLength(
      pilatFixture.elements.length,
    )
    expect((data as { remark?: string }).remark).toBeTruthy()
  })

  it('lève une OverpassError en français si tous les miroirs échouent', async () => {
    const fetchFn = vi.fn().mockRejectedValue(new TypeError('failed to fetch'))
    await expect(fetchOverpass('QUERY', { fetchFn })).rejects.toThrow(
      OverpassError,
    )
    await expect(fetchOverpass('QUERY', { fetchFn })).rejects.toThrow(
      /serveurs de données/i,
    )
    expect(fetchFn).toHaveBeenCalledTimes(2 * OVERPASS_MIRRORS.length)
  })

  it('tente le miroir suivant si la réponse n’est pas du JSON Overpass', async () => {
    const fetchFn = vi
      .fn()
      .mockResolvedValueOnce(new Response('<html>maintenance</html>', { status: 200 }))
      .mockResolvedValueOnce(new Response('{"pas":"overpass"}', { status: 200 }))
    await expect(fetchOverpass('QUERY', { fetchFn })).rejects.toThrow(
      OverpassError,
    )
    expect(fetchFn).toHaveBeenCalledTimes(OVERPASS_MIRRORS.length)
  })

  it('utilise fetch global et les miroirs par défaut si rien n’est injecté', async () => {
    const spy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(okResponse())
    try {
      await fetchOverpass('QUERY')
      expect(spy).toHaveBeenCalledWith(
        OVERPASS_MIRRORS[0],
        expect.objectContaining({ method: 'POST' }),
      )
    } finally {
      spy.mockRestore()
    }
  })

  it('signale les octets reçus au fil du téléchargement', async () => {
    // Une réponse découpée en morceaux, comme l'envoie un serveur Overpass :
    // l'attente dure deux minutes, il faut pouvoir montrer qu'elle avance.
    const brut = new TextEncoder().encode(JSON.stringify(pilatFixture))
    const morceaux = [brut.slice(0, 100), brut.slice(100, 400), brut.slice(400)]
    const corps = new ReadableStream<Uint8Array>({
      start(controller) {
        for (const morceau of morceaux) controller.enqueue(morceau)
        controller.close()
      },
    })
    const fetchFn = vi
      .fn()
      .mockResolvedValue(new Response(corps, { status: 200 }))

    const octets: number[] = []
    const data = await fetchOverpass('QUERY', {
      fetchFn,
      onProgress: (recus) => octets.push(recus),
    })

    // Cumulatif et croissant : c'est ce que l'utilisateur voit défiler.
    expect(octets).toEqual([100, 400, brut.byteLength])
    // Rattaché au fixture plutôt qu'au nombre 4 : ces tests éprouvent le
    // transport, pas la taille du jeu d'essai. Le nombre codé en dur les a
    // fait tomber tous les quatre le jour où le fixture a gagné des chemins
    // tagués (issue #179), pour un défaut qui n'existait pas.
    expect((data as { elements: unknown[] }).elements).toHaveLength(
      pilatFixture.elements.length,
    )
  })

  it('lit quand même la réponse si le corps n’est pas diffusable', async () => {
    // Anciens navigateurs, et doublures de test qui rendent une réponse sans
    // flux : la progression est alors muette, mais le chargement fonctionne.
    const sansCorps = {
      ok: true,
      body: null,
      json: () => Promise.resolve(pilatFixture),
    } as unknown as Response
    const onProgress = vi.fn()
    const data = await fetchOverpass('QUERY', {
      fetchFn: vi.fn().mockResolvedValue(sansCorps),
      onProgress,
    })
    // Rattaché au fixture plutôt qu'au nombre 4 : ces tests éprouvent le
    // transport, pas la taille du jeu d'essai. Le nombre codé en dur les a
    // fait tomber tous les quatre le jour où le fixture a gagné des chemins
    // tagués (issue #179), pour un défaut qui n'existait pas.
    expect((data as { elements: unknown[] }).elements).toHaveLength(
      pilatFixture.elements.length,
    )
    expect(onProgress).not.toHaveBeenCalled()
  })

  it('passe au miroir suivant si le flux se coupe en cours de route', async () => {
    const corps = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(new TextEncoder().encode('{"elements":'))
        controller.error(new Error('connexion perdue'))
      },
    })
    const fetchFn = vi
      .fn()
      .mockResolvedValueOnce(new Response(corps, { status: 200 }))
      .mockResolvedValueOnce(okResponse())
    const data = await fetchOverpass('QUERY', { fetchFn, onProgress: vi.fn() })
    expect(fetchFn).toHaveBeenCalledTimes(2)
    // Rattaché au fixture plutôt qu'au nombre 4 : ces tests éprouvent le
    // transport, pas la taille du jeu d'essai. Le nombre codé en dur les a
    // fait tomber tous les quatre le jour où le fixture a gagné des chemins
    // tagués (issue #179), pour un défaut qui n'existait pas.
    expect((data as { elements: unknown[] }).elements).toHaveLength(
      pilatFixture.elements.length,
    )
  })

  it('signale chaque tentative de miroir via onAttempt', async () => {
    const fetchFn = vi
      .fn()
      .mockRejectedValueOnce(new TypeError('failed to fetch'))
      .mockResolvedValueOnce(okResponse())
    const onAttempt = vi.fn()
    await fetchOverpass('QUERY', { fetchFn, onAttempt })
    expect(onAttempt).toHaveBeenNthCalledWith(1, 0, OVERPASS_MIRRORS.length)
    expect(onAttempt).toHaveBeenNthCalledWith(2, 1, OVERPASS_MIRRORS.length)
  })

  it('envoie la requête en POST avec le corps data=…', async () => {
    const fetchFn = vi.fn().mockResolvedValue(okResponse())
    await fetchOverpass('QUERY', { fetchFn })
    const init = fetchFn.mock.calls[0]![1] as RequestInit
    expect(init.method).toBe('POST')
    expect(init.body as string).toContain('data=')
  })
})

describe('buildAroundQuery', () => {
  it('cherche les itinéraires dans un rayon autour d’un point', () => {
    // Une commune n'est pas une zone Overpass : « autour de Saint-Étienne »
    // se traduit par un rayon, pas par les limites administratives — on
    // marche rarement à l'intérieur du panneau d'entrée de ville.
    const query = buildAroundQuery([4.387178, 45.439695], 12_000)
    expect(query).toContain('[out:json]')
    // Overpass attend (around:rayon,lat,lon) — l'ordre inverse du GeoJSON,
    // et l'inverser silencieusement enverrait la requête au large de la Somalie.
    expect(query).toContain('(around:12000,45.439695,4.387178)')
    expect(query).toContain('route')
    expect(query).toContain('out meta geom')
  })

  it('arrondit les coordonnées sans les tronquer au point de déplacer le centre', () => {
    const query = buildAroundQuery([4.3871784321, 45.4396951234], 5_000)
    expect(query).toMatch(/around:5000,45\.43969\d*,4\.38717\d*/)
  })
})

describe('RAYON_AUTOUR_METERS', () => {
  it('couvre une sortie à la journée sans faire exploser la requête', () => {
    expect(RAYON_AUTOUR_METERS).toBeGreaterThanOrEqual(5_000)
    expect(RAYON_AUTOUR_METERS).toBeLessThanOrEqual(25_000)
  })
})

describe('les tags de chemin (issue #179)', () => {
  /**
   * Mesuré sur la donnée réelle avant d'écrire une ligne : `out meta geom;`
   * sur des relations ne rend que la géométrie des membres. Sur une fenêtre
   * du Pilat, zéro occurrence de `highway` dans 3 Mo — et `highway` est
   * porté par tous les chemins d'OSM.
   *
   * Les demander explicitement coûte +24 % : 450 ko de tags pour 1,84 Mo de
   * géométrie, soit 129 octets par chemin.
   */
  it('les trois requêtes demandent les tags des chemins membres', () => {
    for (const q of [
      buildZoneQuery('pilat'),
      buildRefQuery('GR 7'),
      buildAroundQuery([4.5, 45.4]),
    ]) {
      expect(q).toContain('out meta geom')
      // Les chemins membres, sortis sans géométrie : elle est déjà rendue
      // par la relation, la redemander doublerait la réponse pour rien.
      expect(q).toMatch(/way\(r\.[a-z]+\)/)
      expect(q).toContain('out tags')
    }
  })

  it('rattache les tags retenus aux ways de l’itinéraire', () => {
    const itins = parseOverpassResponse(
      {
        elements: [
          {
            type: 'relation',
            id: 1,
            tags: { route: 'hiking', name: 'Test' },
            members: [
              {
                type: 'way',
                ref: 10,
                geometry: [
                  { lat: 45.4, lon: 4.5 },
                  { lat: 45.4, lon: 4.51 },
                ],
              },
            ],
          },
          {
            type: 'way',
            id: 10,
            tags: {
              surface: 'gravel',
              smoothness: 'good',
              // Bruit qu'on ne garde pas : mesuré, l'essentiel des 450 ko
              // est fait de tags qui ne disent rien d'un sentier.
              maxspeed: '50',
              source: 'cadastre',
            },
          },
        ],
      },
      '2026-01-01T00:00:00Z',
    )
    const way = itins[0]!.ways[0]!
    expect(way.tags?.surface).toBe('gravel')
    expect(way.tags?.smoothness).toBe('good')
    expect(way.tags).not.toHaveProperty('maxspeed')
    expect(way.tags).not.toHaveProperty('source')
  })

  it('laisse `tags` absent quand le chemin n’a rien qui nous intéresse', () => {
    // Et non un objet vide : `tags: {}` se sérialise dans le cache pour ne
    // rien dire, sur chaque way de chaque zone.
    const itins = parseOverpassResponse(
      {
        elements: [
          {
            type: 'relation',
            id: 1,
            tags: { route: 'hiking' },
            members: [
              {
                type: 'way',
                ref: 10,
                geometry: [
                  { lat: 45.4, lon: 4.5 },
                  { lat: 45.4, lon: 4.51 },
                ],
              },
            ],
          },
          { type: 'way', id: 10, tags: { maxspeed: '50' } },
        ],
      },
      '2026-01-01T00:00:00Z',
    )
    expect(itins[0]!.ways[0]!.tags).toBeUndefined()
  })

  it('ne casse pas sur une réponse sans aucun way (zones déjà en cache)', () => {
    const itins = parseOverpassResponse(
      {
        elements: [
          {
            type: 'relation',
            id: 1,
            tags: { route: 'hiking' },
            members: [
              {
                type: 'way',
                ref: 10,
                geometry: [
                  { lat: 45.4, lon: 4.5 },
                  { lat: 45.4, lon: 4.51 },
                ],
              },
            ],
          },
        ],
      },
      '2026-01-01T00:00:00Z',
    )
    expect(itins).toHaveLength(1)
    expect(itins[0]!.ways[0]!.tags).toBeUndefined()
  })
})

/**
 * AUDIT_UX.md, constat U7 — « Les trois » ne dit pas de quoi il s'agit.
 *
 * Ce n'était pas une troncature : il y avait la place de l'afficher en
 * entier à toutes les largeurs. C'était le libellé lui-même, qui laissait
 * deviner ce que la zone réunit.
 *
 * Le test ne fige pas un texte — il vérifie qu'aucun libellé de zone ne
 * laisse la question ouverte, ce qui vaut aussi pour les prochains.
 */
describe('les libellés de zone se suffisent à eux-mêmes', () => {
  it('nomme ce que chaque zone contient, sans quantificateur en l’air', () => {
    const flous = ZONES.filter((zone) =>
      /^(les|la|le|des|du)\s+(trois|deux|quatre|autres?|zones?)\b/i.test(
        zone.label,
      ),
    ).map((zone) => `${zone.id} → « ${zone.label} »`)
    expect(flous).toEqual([])
  })

  it('la zone qui réunit trois territoires les nomme', () => {
    const trois = ZONES.find((zone) => zone.id === 'trois')
    expect(trois).toBeDefined()
    for (const territoire of ['Rhône', 'Loire', 'Pilat']) {
      expect(trois?.label).toContain(territoire)
    }
  })

  /**
   * L'identifiant, lui, ne bouge pas : il est écrit en base comme
   * `lastZoneKey` et sert de clé au cache de zone. Le renommer perdrait
   * silencieusement la zone restaurée au démarrage de qui l'avait choisie.
   */
  it('garde son identifiant, qui vit en base', () => {
    expect(ZONES.some((zone) => zone.id === 'trois')).toBe(true)
  })
})

/**
 * Un groupe de zone se lit à deux endroits qui ne changent jamais ensemble :
 * `ZONES` le porte, `ZonePicker.GROUPES` lui donne un titre affiché. Le
 * panneau ne rend que `ZONES.filter((z) => z.group === groupe.id)` **pour
 * chaque groupe de `GROUPES`** — une zone dont le groupe n'y figure pas ne
 * s'affiche jamais, et aucun test qui ne regarde que l'un des deux fichiers
 * ne peut le voir (CLAUDE.md §4ter).
 */
describe('chaque groupe de ZONES a un titre dans le panneau (#4ter)', () => {
  it('ZonePicker.GROUPES couvre tous les groupes réellement utilisés', async () => {
    const { GROUPES } = await import('../../src/components/zoneGroupes.ts')
    const groupesUtilises = new Set(ZONES.map((zone) => zone.group))
    const groupesTitres = new Set(GROUPES.map((g) => g.id))
    const orphelins = [...groupesUtilises].filter((g) => !groupesTitres.has(g))
    expect(
      orphelins,
      `groupe(s) sans titre dans le panneau : ${orphelins.join(', ')} — leurs zones ne s'affichent jamais`,
    ).toEqual([])
  })
})

/**
 * Le libellé d'une zone peut changer ; la copie en cache, elle, garde celui
 * du jour où elle a été écrite. Sans quoi renommer « Les trois » en
 * « Rhône, Loire et Pilat » n'aurait rien changé pour qui l'avait déjà
 * chargée — le cache tient trente jours.
 */
describe('libelleDeZone', () => {
  it('rend le libellé courant d’une zone connue', () => {
    expect(libelleDeZone('trois', 'Les trois')).toBe('Rhône, Loire et Pilat')
    expect(libelleDeZone('pilat', 'PNR du Pilat')).toBe('PNR du Pilat')
  })

  it('garde le libellé stocké pour ce qui n’est pas une zone', () => {
    // Une recherche par ref ou par ville n'est pas dans ZONES : son libellé
    // vient de la requête, et lui seul le connaît.
    expect(libelleDeZone('ref:GR 65', 'GR 65')).toBe('GR 65')
    expect(libelleDeZone('autour:Saint-Étienne', 'Autour de Saint-Étienne')).toBe(
      'Autour de Saint-Étienne',
    )
  })
})

/*
  Une relation d'itinéraire peut n'avoir que des relations filles — c'est la
  forme normale d'un long itinéraire découpé en tronçons, et OSM l'appelle une
  super-relation. `parseOverpassResponse` l'écarte, puisqu'elle n'a aucun
  membre de type `way`.

  Mesuré le 29/08 autour de Porcelette : deux relations sur neuf sont dans ce
  cas — GR 5G et Via Regia (issue #400). Les deux nomment les mêmes trois
  filles, dont l'une était bien dans la réponse : rien n'était perdu, et
  prévenir aurait été un faux positif.

  D'où la question posée ici : non pas « une relation a-t-elle été écartée »,
  mais « son tracé est-il absent de ce qui reste ». La différence est tout
  l'écart entre une alerte utile et une alerte qu'on apprend à ignorer.

  Cette fonction lit le **résultat** et non la règle qui écarte. Relire la
  condition `ways.length === 0` en serait une seconde écriture, et le §4ter
  dit ce qu'il advient de deux listes qui disent la même règle : elles
  dérivent. Ici, une relation écartée pour un motif qu'on n'a pas prévu est
  attrapée quand même.
*/
/*
  Quatre trous trouvés en injectant un par un les survivants d'`overpass.ts`
  signalés par la vague du 30/08 (#406). Deux autres se sont révélés
  équivalents à l'injection, et sont dits comme tels plus bas.
*/
describe('ce que le chemin de la limitation ne gardait pas (#406)', () => {
  const limite429 = (retryAfter: string | null) =>
    new Response('rate limited', {
      status: 429,
      ...(retryAfter === null ? {} : { headers: { 'Retry-After': retryAfter } }),
    })

  const motDeLerreur = async (fetchFn: unknown) => {
    const erreur: unknown = await fetchOverpass('QUERY', {
      fetchFn: fetchFn as never,
    }).catch((e: unknown) => e)
    return erreur instanceof Error ? erreur.message : String(erreur)
  }

  /*
    Trois mutants survivaient sur `/^\s*\d+\s*$/` : chacune de ses deux
    ancres, et le contrôle entier. Ma première rédaction de ce test ne les
    tuait pas — « après 42 » et « 42 secondes » donnent `NaN` à `Number`, donc
    `null` de toute façon, et l'assertion passait des deux côtés. §1bis : une
    assertion qui peut passer pour une raison qu'on n'a pas voulue n'est pas
    une assertion.

    Ce qui sépare vraiment, c'est une chaîne que le contrôle rejette **et**
    que `Number` accepte. Il y en a : `Number('0x10')` vaut 16,
    `Number('1e3')` vaut mille, et `Number('Infinity')` vaut l'infini. Sans
    ce contrôle, un serveur qui répondrait `Retry-After: 0x10` ferait
    afficher « Réessayez dans 16 secondes » sans l'avoir dit.
  */
  it('n’accepte un délai que s’il est écrit en chiffres décimaux', () => {
    expect(delaiDeReessai('42')).toBe(42)
    expect(delaiDeReessai('  7  '), 'les espaces autour restent tolérés').toBe(7)
    expect(delaiDeReessai('0x10'), 'Number en ferait 16').toBeNull()
    expect(delaiDeReessai('1e3'), 'Number en ferait mille').toBeNull()
    expect(delaiDeReessai('Infinity'), 'Number en ferait l’infini').toBeNull()
  })

  /*
    La RFC 9110 autorise `Retry-After` sous deux formes : un nombre de
    secondes **ou** une date HTTP. La seconde n'était éprouvée nulle part.
  */
  it('ne tire pas un délai d’une date HTTP', () => {
    expect(delaiDeReessai('Wed, 21 Oct 2015 07:28:00 GMT')).toBeNull()
  })

  /*
    Soixante secondes font une minute, pas « 1 minutes ». L'accord était
    écrit et n'était éprouvé par personne — le même défaut que celui trouvé
    dans le libellé du téléchargement, à quelques heures d'intervalle.
  */
  it('accorde la minute au singulier', async () => {
    const fetchFn = vi.fn().mockResolvedValue(limite429('60'))
    expect(await motDeLerreur(fetchFn)).toContain('Réessayez dans 1 minute.')
  })

  /*
    Un délai de seize heures s'affichait « Réessayez dans 958 minutes » —
    vu le 26/12 par deux parcours de personas, avec 329 minutes à l'autre.
    Au-delà de l'heure, on parle en heures : personne ne divise par soixante
    devant un message d'erreur.
  */
  it('dit en heures un délai de plus d’une heure', async () => {
    const seizeHeures = vi.fn().mockResolvedValue(limite429(String(958 * 60)))
    expect(await motDeLerreur(seizeHeures)).toContain('Réessayez dans 15\u00a0h\u00a058.')
    const uneHeure = vi.fn().mockResolvedValue(limite429('3600'))
    expect(await motDeLerreur(uneHeure)).toContain('Réessayez dans 1\u00a0h.')
    const sousLHeure = vi.fn().mockResolvedValue(limite429('3540'))
    expect(await motDeLerreur(sousLHeure)).toContain('Réessayez dans 59 minutes.')
    // Arrondi vers le haut, comme les minutes : 3 601 s font 1 h 01, pas 1 h.
    const justeApres = vi.fn().mockResolvedValue(limite429('3601'))
    expect(await motDeLerreur(justeApres)).toContain('Réessayez dans 1\u00a0h\u00a001.')
  })

  /*
    Deux miroirs qui limitent ne disent pas forcément la même attente. On
    retient **la plus courte** : c'est celle qui permet de réessayer le plus
    tôt, et annoncer la plus longue ferait attendre pour rien.

    Cinq mutants survivaient sur cette comparaison — dont un qui la
    remplaçait par `true`, c'est-à-dire « garde toujours le dernier vu ».
  */
  it('annonce la plus courte des attentes, pas la dernière vue', async () => {
    /*
      L'ordre compte, et ma première version l'avait manqué : avec 120 puis
      30, garder « la plus courte » et garder « la dernière vue » donnent le
      même résultat, et le test passait des deux côtés. Il faut que la plus
      courte arrive **en premier**.

      Il n'y a que deux miroirs : une troisième réponse ne serait jamais lue,
      et c'est ce qui rendait le cas inatteignable.
    */
    const fetchFn = vi
      .fn()
      .mockResolvedValueOnce(limite429('30'))
      .mockResolvedValueOnce(limite429('120'))
    expect(await motDeLerreur(fetchFn)).toContain('Réessayez dans 30 secondes.')
  })

  /*
    Un miroir qui limite sans dire combien de temps attendre ne doit pas
    effacer ce qu'un autre a dit. Sans la garde `delai !== null`, le second
    miroir écrase le délai du premier par « rien », et la personne perd une
    information qu'on avait.

    Ce cas est le plus probable des deux en vrai : `Retry-After` est un
    en-tête que le navigateur cache par défaut sur une réponse d'un autre
    domaine, comme le dit le commentaire de `delaiDeReessai`. Un miroir sur
    deux qui le laisse passer est déjà une bonne journée.
  */
  it('ne laisse pas un miroir muet effacer le délai d’un autre', async () => {
    const fetchFn = vi
      .fn()
      .mockResolvedValueOnce(limite429('45'))
      .mockResolvedValueOnce(limite429(null))
    expect(await motDeLerreur(fetchFn)).toContain('Réessayez dans 45 secondes.')
  })

  /*
    Un 500 n'est pas un 429. Le premier veut dire « ça va mal chez nous », le
    second « nous refusons la vôtre » — et le §319 dit tout ce que coûte de
    confondre les deux : on envoie chercher son réseau quelqu'un dont le
    réseau va très bien.

    Le test existant sur le non-200 ne comptait que les appels ; rien ne
    gardait le message.
  */
  it('ne prend pas une panne de serveur pour un refus', async () => {
    const fetchFn = vi
      .fn()
      .mockResolvedValue(new Response('boom', { status: 500 }))
    const message = await motDeLerreur(fetchFn)
    expect(message).toContain('Impossible de joindre')
    expect(message, 'aucun refus n’a été signifié').not.toContain('limitent')
  })
})

describe('les questions que la vague a posées (#406)', () => {
  /*
    `buildZoneQuery('zone-qui-nexiste-pas')` n'était appelé nulle part.
    Retirer la garde, ou vider son message, ne faisait rougir personne — et
    le type de l'erreur compte : `OverpassError` porte un message affichable
    tel quel, un `TypeError` sur `zone.areaSelectors` n'en porte pas.
  */
  it('refuse une zone inconnue, avec un message qui la nomme', () => {
    expect(() => buildZoneQuery('zone-qui-nexiste-pas')).toThrow(OverpassError)
    expect(() => buildZoneQuery('zone-qui-nexiste-pas')).toThrow(
      /zone-qui-nexiste-pas/,
    )
  })

  /*
    Le commentaire de `buildRefQuery` promet une recherche « tolérante sur les
    espaces ». `\s+` remplacé par `\s` survivait : la promesse n'était tenue
    que pour un espace unique, et personne ne l'aurait su.
  */
  it('cherche une ref à espaces multiples comme une ref à espace simple', () => {
    expect(buildRefQuery('GR  7')).toBe(buildRefQuery('GR 7'))
  })

  /*
    Les identifiants d'OSM ne partagent pas d'espace de noms : une relation et
    un chemin peuvent porter le même nombre. Le premier passage indexe les
    tags **des chemins seulement** ; sans ce filtre, les tags d'une relation
    iraient se ranger sous l'identifiant d'un chemin homonyme, et ressortiraient
    attachés à lui.

    Aucune fixture n'avait cette collision, donc rien ne gardait le filtre.
  */
  it('n’attribue pas à un chemin les tags d’une relation de même identifiant', () => {
    const MEME_ID = 777
    const data = {
      elements: [
        {
          type: 'relation',
          id: MEME_ID,
          tags: { route: 'hiking', surface: 'asphalt' },
          members: [
            {
              type: 'way',
              ref: MEME_ID,
              geometry: [
                { lat: 45.4, lon: 4.5 },
                { lat: 45.4, lon: 4.51 },
              ],
            },
          ],
        },
        { type: 'way', id: MEME_ID },
      ],
    }
    const [itineraire] = parseOverpassResponse(data, FETCHED_AT)
    expect(
      itineraire!.ways[0]!.tags,
      'le chemin n’a aucun tag : ceux de la relation ne doivent pas lui échoir',
    ).toBeUndefined()
  })

  /*
    Le balisage peint (#286) : `osmc:symbol` remplacé par une clé vide
    survivait, donc rien n'assurait qu'il traverse le parseur. C'est le champ
    dont #377 a montré qu'il disparaissait en silence.
  */
  it('emporte osmc:symbol et operator quand la relation les porte', () => {
    const data = {
      elements: [
        {
          type: 'relation',
          id: 800,
          tags: {
            route: 'hiking',
            'osmc:symbol': 'red:red:white_bar',
            operator: 'FFRandonnée',
          },
          members: [
            {
              type: 'way',
              ref: 801,
              geometry: [
                { lat: 45.4, lon: 4.5 },
                { lat: 45.4, lon: 4.51 },
              ],
            },
          ],
        },
      ],
    }
    const [itineraire] = parseOverpassResponse(data, FETCHED_AT)
    expect(itineraire!.osmcSymbol).toBe('red:red:white_bar')
    expect(itineraire!.operator).toBe('FFRandonnée')
  })

  /*
    #595 : les tronçons du GR NC1 n'ont ni `name` ni `ref` dans OSM, et
    s'affichaient « Itinéraire 18301286 ». Tags relevés sur Overpass le 30/10.
  */
  describe('une relation sans nom ni ref (#595)', () => {
    function nomDe(tags: Record<string, string>): string | null {
      const data = {
        elements: [
          {
            type: 'relation',
            id: 18301286,
            tags: { route: 'hiking', ...tags },
            members: [
              {
                type: 'way',
                ref: 801,
                geometry: [
                  { lat: -22.2, lon: 166.7 },
                  { lat: -22.2, lon: 166.71 },
                ],
              },
            ],
          },
        ],
      }
      return parseOverpassResponse(data, FETCHED_AT)[0]!.name
    }

    it('se nomme de ses deux extrémités', () => {
      expect(nomDe({ from: 'Ouénarou', to: 'Refuge des Tristaniopsis' })).toBe(
        'Ouénarou – Refuge des Tristaniopsis',
      )
    })

    it('garde son vrai nom quand elle en a un', () => {
      expect(nomDe({ name: 'Tour du Pilat', from: 'A', to: 'B' })).toBe('Tour du Pilat')
    })

    it('n’invente pas de sous-titre à une relation qui a sa ref', () => {
      expect(nomDe({ ref: 'GR 7', from: 'A', to: 'B' })).toBeNull()
    })

    it('ne se nomme pas d’une seule extrémité, même si l’autre est vide', () => {
      expect(nomDe({ from: 'Ouénarou' })).toBeNull()
      expect(nomDe({ to: 'Ouénarou' })).toBeNull()
      expect(nomDe({ from: 'Ouénarou', to: '  ' })).toBeNull()
    })
  })

  /*
    Deux survivants qu'on ne rechassera pas, injectés et vérifiés sans effet :

    - retirer `element.type !== 'relation'` du second passage laisse les
      chemins entrer, mais un chemin n'a pas de membres, donc `ways.length`
      vaut zéro et il ressort une ligne plus bas ;
    - remplacer `if (utiles)` par `true` range `undefined` dans la table des
      tags, et `tagsParWay.get()` rendait déjà `undefined` pour une clé
      absente.

    Dire d'un survivant qu'il n'en est pas un fait partie de la lecture (§6bis).
  */
})

describe('relationsPerdues', () => {
  const enfantPresent = {
    type: 'relation',
    id: 20,
    tags: { route: 'hiking', name: 'GR 5G' },
    members: [
      {
        type: 'way',
        ref: 200,
        geometry: [
          { lat: 45.4, lon: 4.5 },
          { lat: 45.4, lon: 4.51 },
        ],
      },
    ],
  }
  const superRelation = (id: number, enfants: number[]) => ({
    type: 'relation',
    id,
    tags: { route: 'hiking', name: `super ${String(id)}` },
    members: enfants.map((ref) => ({ type: 'relation', ref })),
  })

  it('ne signale rien quand une fille de la super-relation est là', () => {
    const data = { elements: [superRelation(10, [20, 21, 22]), enfantPresent] }
    const perdues = relationsPerdues(data, parseOverpassResponse(data, FETCHED_AT))
    expect(perdues).toEqual([])
  })

  it('signale la super-relation dont aucune fille n’est revenue', () => {
    const data = { elements: [superRelation(10, [98, 99]), enfantPresent] }
    const perdues = relationsPerdues(data, parseOverpassResponse(data, FETCHED_AT))
    expect(perdues).toEqual([10])
  })

  it('ne signale pas une relation qui a bien donné un itinéraire', () => {
    const data = { elements: [enfantPresent] }
    const perdues = relationsPerdues(data, parseOverpassResponse(data, FETCHED_AT))
    expect(perdues).toEqual([])
  })

  /*
    Ce test passait pour la mauvaise raison. La limite administrative n'avait
    **aucun membre**, donc la garde « sans fille, on ne sait pas que le tracé
    existe » l'écartait avant qu'on ait regardé son tag — et retirer le
    contrôle du tag ne faisait rougir personne. La vague de mutation du 30/08
    l'a montré en remplaçant la condition par `false`.

    Elle porte maintenant des relations filles, comme une vraie super-relation
    en porterait : seule l'absence de `route` peut désormais l'écarter.
  */
  it('ignore les relations qui ne sont pas des itinéraires', () => {
    const data = {
      elements: [
        {
          type: 'relation',
          id: 30,
          tags: { type: 'boundary' },
          members: [{ type: 'relation', ref: 97 }],
        },
        enfantPresent,
      ],
    }
    const perdues = relationsPerdues(data, parseOverpassResponse(data, FETCHED_AT))
    expect(perdues).toEqual([])
  })

  /*
    `out ids` ne rend aucun tag, et une relation sans tags n'a rien
    d'exotique dans une réponse Overpass. Le code lit `element.tags?.route` ;
    sans ce test, l'optionnel pouvait sauter sans que rien ne bronche — et la
    fonction lèverait alors sur une réponse parfaitement ordinaire.
  */
  it('ne lève pas sur une relation dépourvue de tags', () => {
    const data = {
      elements: [
        { type: 'relation', id: 40, members: [{ type: 'relation', ref: 96 }] },
        enfantPresent,
      ],
    }
    expect(() =>
      relationsPerdues(data, parseOverpassResponse(data, FETCHED_AT)),
    ).not.toThrow()
    expect(relationsPerdues(data, parseOverpassResponse(data, FETCHED_AT))).toEqual(
      [],
    )
  })

  /*
    Une relation peut porter **à la fois** des chemins et des relations
    filles — un itinéraire dont une partie est tracée directement et l'autre
    déléguée à un tronçon. Elle rend donc un itinéraire, et ne doit pas être
    comptée perdue sous prétexte que sa fille est absente : son tracé est à
    l'écran.

    Sans ce cas, la garde `rendus.has(element.id)` pouvait disparaître sans
    rougir, parce qu'aucune relation des tests n'avait les deux sortes de
    membres.
  */
  it('ne compte pas perdue une relation qui a rendu son tracé', () => {
    const mixte = {
      type: 'relation',
      id: 50,
      tags: { route: 'hiking', name: 'moitié tracée, moitié déléguée' },
      members: [
        {
          type: 'way',
          ref: 500,
          geometry: [
            { lat: 45.4, lon: 4.5 },
            { lat: 45.4, lon: 4.51 },
          ],
        },
        { type: 'relation', ref: 95 },
      ],
    }
    const data = { elements: [mixte] }
    const itineraires = parseOverpassResponse(data, FETCHED_AT)
    expect(itineraires.map((i) => i.osmRelationId)).toEqual([50])
    expect(relationsPerdues(data, itineraires)).toEqual([])
  })

  /*
    Un survivant qu'on ne rechassera pas : retirer `element.type !== 'relation'`
    ne change aucun résultat. Un chemin ou un nœud n'a pas de membre
    `relation`, donc `filles.length === 0` l'écarte une ligne plus bas. Le
    contrôle du type reste pour dire l'intention, pas parce qu'il décide.
  */

  /*
    Ce test dit l'inverse de ce que j'avais écrit d'abord. La fixture du Pilat
    porte une « Relation sans géométrie » dont l'unique membre est un nœud :
    ma première version la signalait, et faisait rougir un test qui passait
    depuis toujours. Elle avait raison contre moi — cette relation-là n'a de
    tracé nulle part, ni ici ni dans OSM, et prévenir pour elle serait le faux
    positif qui apprend à ignorer l'alerte suivante (§1bis).
  */
  it('ne signale pas une relation sans fille : son tracé n’existe nulle part', () => {
    const data = { elements: [superRelation(10, []), enfantPresent] }
    const perdues = relationsPerdues(data, parseOverpassResponse(data, FETCHED_AT))
    expect(perdues).toEqual([])
  })
})

/*
  La page d'erreur d'Overpass (#813) : `overpass.kumi.systems` a répondu le
  07/12 un 200 en HTML, sa base absente. Le contrôle des sources la prenait
  pour un format changé.
*/
describe('estUnePageDErreurOverpass', () => {
  const page = (corps: string) =>
    '<?xml version="1.0" encoding="UTF-8"?>\n<html><head><title>OSM3S Response</title></head><body>\n' +
    '<p>The data included in this document is from www.openstreetmap.org.</p>\n' +
    corps +
    '\n</body></html>'

  it('reconnaît la page d’erreur rendue le 07/12, base absente', () => {
    expect(
      estUnePageDErreurOverpass(
        page(
          '<p><strong style="color:#FF0000">Error</strong>: runtime error: open64: 2 No such file or directory /opt/osm/db//osm3s_osm_base Unix_Socket::7 </p>',
        ),
      ),
    ).toBe(true)
  })

  it('ne prend pas pour une panne une page Overpass sans erreur', () => {
    expect(estUnePageDErreurOverpass(page('<p>Rien à signaler.</p>'))).toBe(false)
  })

  it('ne prend pas pour une panne une autre page HTML qui parlerait d’erreur', () => {
    expect(
      estUnePageDErreurOverpass(
        '<html><head><title>Maintenance</title></head><body><strong>Error</strong>: runtime error</body></html>',
      ),
    ).toBe(false)
  })

  it('ne prend pas pour une panne une réponse JSON', () => {
    expect(estUnePageDErreurOverpass('{"version":0.6,"elements":[]}')).toBe(false)
  })
})

