import { describe, it, expect } from 'vitest'
import {
  messageDeZone,
  messageDeRepliSurCache,
  messageDeRestauration,
  tonDuMessageDeZone,
} from '../../src/core/messageDeZone.ts'

/**
 * Issue #550 — le quatrième chemin : la zone restaurée au démarrage.
 *
 * Elle s'affichait sans rien dire, ni de ce qu'elle a de travers, ni de son
 * âge ou de son schéma — trois gardes que les autres chemins appliquent. On
 * la montre quand même (aucun réseau ne part au démarrage) : ce qui manquait,
 * c'est la phrase.
 */
describe('la zone restaurée au démarrage', () => {
  /*
    Formulé comme Mousse de Poche (« extrait du … ») à la demande de Cédric
    le 20/10 : une date et une raison, plutôt qu'un « copie ancienne » qui
    ne dit ni de quand ni ce qui manque.
  */
  const LE_12_JUILLET = '2026-07-12T09:00:00.000Z'

  it('ne dit rien d’une copie à jour et entière', () => {
    expect(
      messageDeRestauration({
        itineraires: 12,
        perimee: null,
        telechargeeLe: LE_12_JUILLET,
      }),
    ).toBeNull()
  })

  it('se dit comme une chose à savoir, et une panne reste une erreur (#1098)', () => {
    for (const perimee of ['age', 'ancienne', 'future'] as const) {
      const message = messageDeRestauration({ itineraires: 12, perimee, telechargeeLe: LE_12_JUILLET })
      expect(tonDuMessageDeZone(message ?? ''), perimee).toBe('attention')
      const vide = messageDeRestauration({ itineraires: 0, perimee, telechargeeLe: LE_12_JUILLET })
      expect(tonDuMessageDeZone(vide ?? ''), `${perimee}, zone vide`).toBe('erreur')
    }
    expect(tonDuMessageDeZone(messageDeZone({ itineraires: 0 }) ?? '')).toBe('erreur')
    expect(tonDuMessageDeZone(messageDeRepliSurCache({ itineraires: 12 }))).toBe('erreur')
  })

  it('dit ce que la zone a de travers, comme au chargement', () => {
    expect(
      messageDeRestauration({
        itineraires: 12,
        partielle: true,
        perimee: null,
        telechargeeLe: LE_12_JUILLET,
      }),
    ).toBe(messageDeZone({ itineraires: 12, partielle: true }))
  })

  it('date une copie trop vieille', () => {
    const message = messageDeRestauration({
      itineraires: 12,
      perimee: 'age',
      telechargeeLe: LE_12_JUILLET,
    })
    expect(message).toMatch(/^Tracés téléchargés le 12\/07\/2026\./)
    expect(message).toMatch(/Actualiser les tracés/)
    expect(message).not.toMatch(/version précédente/)
  })

  it('dit ce qui manque à une copie d’une version précédente', () => {
    const message = messageDeRestauration({
      itineraires: 12,
      perimee: 'ancienne',
      telechargeeLe: LE_12_JUILLET,
    })
    expect(message).toMatch(/version précédente de Sentiers, le 12\/07\/2026/)
    // Ce qui manque à **toutes** les copies anciennes, la plus récente
    // comprise : au schéma 2 le balisage peint y était déjà (27/12).
    expect(message).toMatch(/étapes de GR/)
    expect(message).not.toMatch(/balisage/)
    expect(message).toMatch(/Actualiser les tracés/)
  })

  /*
    Mousse traite ce cas à part (« une version plus récente a gardé vos
    favoris ») : un onglet resté sur l'ancienne version relit une copie
    écrite par la nouvelle. « Version précédente » y serait faux.
  */
  it('ne prend pas une copie d’une version plus récente pour une ancienne', () => {
    const message = messageDeRestauration({
      itineraires: 12,
      perimee: 'future',
      telechargeeLe: LE_12_JUILLET,
    })
    expect(message).toMatch(/version plus récente de Sentiers/)
    expect(message).not.toMatch(/précédente/)
  })

  it('dit les deux quand la copie est vieille et tronquée', () => {
    const message = messageDeRestauration({
      itineraires: 12,
      partielle: true,
      perimee: 'age',
      telechargeeLe: LE_12_JUILLET,
    })
    expect(message).toMatch(/12\/07\/2026/)
    expect(message).toMatch(/surestimés/)
  })
})

/**
 * Issue #404 — ce qu'une zone a de travers, et où cette phrase se compose.
 *
 * Les trois diagnostics de zone (rien trouvé, zone tronquée, itinéraires
 * découpés jamais rendus) vivaient dans `loadZone`, **après** le retour
 * anticipé qui sert une zone en cache. Ils n'étaient donc dits qu'au premier
 * chargement, c'est-à-dire une fois tous les trente jours, et jamais lors
 * des visites suivantes — celles où l'on regarde ses pourcentages.
 *
 * Le remède est celui du §4 : la condition devient une fonction nommée,
 * consultée par les deux chemins, plutôt que recopiée dans le second.
 */
describe('ce qu’une zone a de travers', () => {
  it('ne dit rien d’une zone entière', () => {
    expect(messageDeZone({ itineraires: 12 })).toBeNull()
    expect(
      messageDeZone({ itineraires: 12, partielle: false, perdues: 0 }),
    ).toBeNull()
  })

  it('dit quoi faire quand la zone est vide', () => {
    expect(messageDeZone({ itineraires: 0 })).toMatch(
      /Aucun itinéraire balisé/,
    )
  })

  // #745 : « Actualiser » refaisait la même recherche vide.
  it('propose la zone du territoire à une ville de Nouvelle-Calédonie', () => {
    const vide = (zoneKey: string) => messageDeZone({ itineraires: 0, zoneKey }) ?? ''
    for (const cle of ['autour:166.4500,-22.2700,25000', 'autour:167.2400,-20.9200,25000']) {
      expect(vide(cle)).toContain('« Nouvelle-Calédonie »')
      expect(vide(cle)).not.toContain('Actualiser')
    }
    // Lyon, et la zone du territoire elle-même.
    for (const cle of ['autour:4.8350,45.7500', 'nouvelle-caledonie']) {
      expect(vide(cle)).toContain('Actualiser')
    }
  })

  // #1116 : Pointe-à-Pitre, Fort-de-France, Maripasoula, Cilaos, Mamoudzou.
  it.each([
    ['Guadeloupe', '-61.5331,16.2411'],
    ['Martinique', '-61.0733,14.6037'],
    ['Guyane', '-54.0288,3.6426'],
    ['La Réunion', '55.4717,-21.1341'],
    ['Mayotte', '45.2279,-12.7806'],
  ])('propose « %s » à une de ses communes', (nom, centre) => {
    expect(messageDeZone({ itineraires: 0, zoneKey: `autour:${centre},25000` })).toContain(`« ${nom} »`)
  })

  /*
    Une zone tronquée est le plus coûteux des trois : rien ne la distingue
    d'une zone entière à l'écran, et le pourcentage calculé dessus est
    surestimé — le dénominateur manque de ce qui n'est jamais revenu.
  */
  it('dit qu’une zone tronquée gonfle les pourcentages', () => {
    const message = messageDeZone({ itineraires: 12, partielle: true })
    expect(message).toMatch(/en partie/)
    expect(message, 'la conséquence compte plus que la cause').toMatch(
      /surestim/,
    )
  })

  it('dit combien d’itinéraires découpés manquent', () => {
    expect(messageDeZone({ itineraires: 12, perdues: 3 })).toContain('3 ')
  })

  /*
    `toContain('1 itinéraire')` serait satisfait par « 1 itinéraires » — le
    pluriel contient le singulier, et le §1bis a déjà mordu là-dessus sur le
    libellé de téléchargement. On vise donc les verbes, qui diffèrent.
  */
  it('accorde le singulier', () => {
    const un = messageDeZone({ itineraires: 12, perdues: 1 }) ?? ''
    expect(un).toContain('est découpé')
    expect(un).toContain('il n’est donc pas affiché')
    const trois = messageDeZone({ itineraires: 12, perdues: 3 }) ?? ''
    expect(trois).toContain('sont découpés')
    expect(trois).toContain('ils ne sont donc pas affichés')
  })

  /**
   * L'ordre des trois, et il n'est pas décoratif : une zone vide dont
   * Overpass a signalé l'interruption doit d'abord dire qu'elle est vide,
   * parce que c'est ce que la personne voit. Le §2 range ce choix parmi ceux
   * qui se décident — il est donc écrit ici plutôt que supposé.
   */
  it('annonce d’abord le plus visible', () => {
    expect(
      messageDeZone({ itineraires: 0, partielle: true, perdues: 2 }),
    ).toMatch(/Aucun itinéraire balisé/)
    expect(
      messageDeZone({ itineraires: 12, partielle: true, perdues: 2 }),
    ).toMatch(/en partie/)
  })

  /**
   * Une zone mise en cache avant #404 ne porte aucun des deux faits. Leur
   * absence veut dire « on ne sait pas », et on se tait — c'est exactement
   * ce que fait l'application aujourd'hui pour toutes les zones.
   *
   * L'alternative écartée : périmer ces copies pour les redemander à
   * Overpass. Elle aurait fermé l'angle mort tout de suite, au prix d'une
   * interrogation complète pour tout le monde, y compris ceux dont la zone
   * n'a jamais rien eu de travers. L'angle mort se referme seul en trente
   * jours (`CACHE_TTL_MS`), et d'ici là ces zones se comportent comme
   * avant — jamais plus mal.
   */
  it('se tait sur une zone écrite avant que le fait ne soit gardé', () => {
    expect(messageDeZone({ itineraires: 12 })).toBeNull()
  })
})

/**
 * Le message du repli sur cache, sorti de `trancheZone.ts` (issue #539,
 * sprint 8) : même composition que `messageDeZone`, mais sur un chemin qui
 * dit en plus que les miroirs sont injoignables — et qui écarte le conseil
 * « Réessayez avec “Actualiser les tracés” » sur une zone vide, puisque
 * c'est justement ce geste qui vient d'échouer.
 */
describe('le repli sur une zone en cache quand les miroirs sont injoignables', () => {
  it("dit l'injoignabilité seule sur une zone entière", () => {
    expect(messageDeRepliSurCache({ itineraires: 12 })).toBe(
      'Serveurs OpenStreetMap injoignables : affichage des tracés en cache (ils datent peut-être un peu).',
    )
  })

  it('ajoute que les pourcentages sont surestimés sur une zone tronquée', () => {
    const message = messageDeRepliSurCache({ itineraires: 12, partielle: true })
    expect(message).toMatch(/injoignables/i)
    expect(message).toMatch(/surestim/i)
  })

  it('ajoute combien d’itinéraires découpés manquent', () => {
    expect(messageDeRepliSurCache({ itineraires: 12, perdues: 3 })).toMatch(
      /3 itinéraires/,
    )
  })

  it('ne conseille pas d’actualiser sur une zone vide', () => {
    const message = messageDeRepliSurCache({ itineraires: 0 })
    expect(message).toMatch(/injoignables/i)
    expect(message).not.toMatch(/Actualiser/i)
  })
})
