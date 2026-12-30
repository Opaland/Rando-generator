import { rangerApresCoup } from '../../src/store/sortieInterrompue.ts'
import 'fake-indexeddb/auto'
import { describe, it, expect, beforeEach } from 'vitest'
import {
  creerTrancheSortie,
  etatSortieInitial,
  type EtatSortie,
  type PortsSortie,
  type TrancheSortie,
} from '../../src/store/enregistrementSlice.ts'
import { openSentiersDb, type SentiersDb } from '../../src/db/database.ts'
import { entete } from '../../src/core/reprise.ts'
import { enregistreurVide } from '../../src/core/recorder.ts'
import type { Track } from '../../src/core/types.ts'
import type { Veilleur } from '../../src/store/veilleGeo.ts'

/**
 * Issue #152, l'enregistrement vu de l'application.
 *
 * Tout ce que ce fichier vérifie était jusqu'ici gardé par des tests e2e —
 * c'est-à-dire par le plus lent et le plus fragile des moyens, et seulement
 * dans les états qu'un parcours de navigateur sait atteindre. La file
 * d'écriture, le compteur de points déjà écrits, la reprise après un onglet
 * tué et le passage en pause sur erreur GPS se sont chacun cassés au moins
 * une fois cette nuit ; ils s'éprouvent tous sans navigateur.
 */

const T0 = 1_700_000_000_000

let horloge = T0
let etat: EtatSortie
let base: SentiersDb
let rangees: Track[]
/**
 * Ce que `rangerTrace` répond : la trace est-elle sur le disque ? Une
 * fonction plutôt qu'un booléen, pour qu'un test puisse faire attendre le
 * rangement — c'est pendant cette attente qu'une autre sortie peut démarrer.
 */
let rangement: () => Promise<boolean>
let demonstrationQuittee: number
let veilleurs: Veilleur[]
let veilleDisponible: boolean
/**
 * Les **demandes** de veille, dans l'ordre — distinctes des veilleurs
 * ouverts (issue #462).
 *
 * `veilleurs` dit qui tient un suivi ; il ne dit pas qui vient de le
 * demander. La nuance a rendu un test creux : « rouvre la veille en
 * reprenant » assertait `toContain('sortie')` alors que le veilleur y était
 * encore faute d'avoir jamais été retiré — la pause ne relâche pas le suivi.
 * Le test passait la ligne de reprise supprimée.
 *
 * Un compteur d'appels répond à la question posée, et y répond quelle que
 * soit la décision qui sera prise sur la pause.
 */
let demandesDeVeille: string[]
/**
 * Combien de fois l'état a été reposé — c'est-à-dire combien de fois React
 * repeindrait. Sert à mesurer ce qu'une position qui n'apporte rien coûte
 * (issue #469).
 */
let posesEtat: number
let compteur = 0

function position(i: number, altitude: number | null = 200) {
  return {
    coords: {
      longitude: 4.8 + i / 1000,
      latitude: 45.75,
      accuracy: 8,
      altitude,
    },
    timestamp: T0 + i * 1000,
  } as GeolocationPosition
}

function ports(): PortsSortie {
  return {
    lire: () => etat,
    poser: (partiel) => {
      posesEtat += 1
      etat = { ...etat, ...partiel }
    },
    base: () => base,
    rangerTrace: (trace) => {
      rangees.push(trace)
      return rangement()
    },
    quitterDemonstration: () => {
      demonstrationQuittee += 1
    },
    veille: {
      demarrer: (qui) => {
        demandesDeVeille.push(qui)
        if (!veilleDisponible) return false
        veilleurs.push(qui)
        return true
      },
      arreter: (qui) => {
        veilleurs = veilleurs.filter((v) => v !== qui)
      },
      // « Reprendre » relance : un suivi neuf, pas l'ancien présumé vivant.
      relancer: (qui) => {
        demandesDeVeille.push(`relance:${qui}`)
        return veilleDisponible
      },
    },
    maintenant: () => horloge,
  }
}

let tranche: TrancheSortie

beforeEach(async () => {
  compteur += 1
  horloge = T0
  etat = etatSortieInitial()
  rangees = []
  rangement = () => Promise.resolve(true)
  demonstrationQuittee = 0
  veilleurs = []
  demandesDeVeille = []
  posesEtat = 0
  veilleDisponible = true
  base = await openSentiersDb(`sentiers-tranche-${String(compteur)}`)
  tranche = creerTrancheSortie(ports())
})

/** Démarre et marche `n` pas, écritures terminées. */
async function marcher(n: number): Promise<void> {
  tranche.actions.demarrerSortie()
  for (let i = 1; i <= n; i++) {
    horloge = T0 + i * 1000
    tranche.surPosition(position(i))
  }
  await tranche.ecrituresTerminees()
}

describe('l’horloge par défaut', () => {
  // Trouvé par mutation du 17/10 : chaque test de ce fichier fournit son
  // propre `maintenant`, donc le repli sur `Date.now()` n'était jamais
  // atteint.
  it('utilise Date.now() quand aucune horloge n’est injectée', () => {
    const avecHorloge = ports()
    const sansHorloge = creerTrancheSortie({
      lire: avecHorloge.lire,
      poser: avecHorloge.poser,
      base: avecHorloge.base,
      rangerTrace: avecHorloge.rangerTrace,
      quitterDemonstration: avecHorloge.quitterDemonstration,
      veille: avecHorloge.veille,
    })
    const avant = Date.now()
    sansHorloge.actions.demarrerSortie()
    const apres = Date.now()
    expect(etat.enregistrement.demarreA).not.toBeNull()
    expect(etat.enregistrement.demarreA).toBeGreaterThanOrEqual(avant)
    expect(etat.enregistrement.demarreA).toBeLessThanOrEqual(apres)
  })
})

describe('démarrer', () => {
  it('ouvre la veille, quitte la démonstration, et part de zéro', async () => {
    tranche.actions.demarrerSortie()
    expect(etat.enregistrement.etat).toBe('enregistrement')
    expect(veilleurs).toEqual(['sortie'])
    expect(demonstrationQuittee).toBe(1)
    await tranche.ecrituresTerminees()
    expect(await base.lireEntete()).toBeDefined()
    expect(await base.compterPointsEnregistres()).toBe(0)
  })

  it('ne redémarre pas une sortie déjà commencée', () => {
    tranche.actions.demarrerSortie()
    const debut = etat.enregistrement.demarreA
    horloge = T0 + 60_000
    tranche.actions.demarrerSortie()
    expect(etat.enregistrement.demarreA).toBe(debut)
    expect(demonstrationQuittee).toBe(1)
  })

  it('refuse et le dit quand le navigateur n’a pas de géolocalisation', () => {
    veilleDisponible = false
    tranche.actions.demarrerSortie()
    expect(etat.enregistrement.etat).toBe('repos')
    expect(etat.sortieErreur).toMatch(/localisation/i)
  })

  /**
   * Le défaut le plus coûteux de la nuit du 23/08 : l'effacement de
   * l'ancien tampon courait en parallèle des premières positions, et
   * l'effacement gagnait la course. Une sortie démarrée puis rechargée
   * revenait vide — quatre points écrits, zéro relu.
   */
  it('n’efface pas le tampon par-dessus les premières positions', async () => {
    await base.ajouterPointsEnregistres([
      { lon: 1, lat: 1, instant: 1, precisionMetres: 1, altitude: null },
    ])
    await marcher(4)
    expect(await base.compterPointsEnregistres()).toBe(4)
    const lus = await base.lirePointsEnregistres()
    expect(lus.map((p) => p.lon)).toEqual(etat.enregistrement.points.map((p) => p.lon))
  })
})

describe('les points', () => {
  it('retient ce qui arrive en marche, et l’écrit une seule fois', async () => {
    await marcher(6)
    expect(etat.enregistrement.points).toHaveLength(6)
    expect(await base.compterPointsEnregistres()).toBe(6)
  })

  it('ignore une position reçue en pause', async () => {
    await marcher(3)
    horloge = T0 + 10_000
    tranche.actions.suspendreSortie()
    tranche.surPosition(position(50))
    await tranche.ecrituresTerminees()
    expect(etat.enregistrement.points).toHaveLength(3)
    expect(await base.compterPointsEnregistres()).toBe(3)
  })

  it('ignore une position reçue avant tout démarrage', async () => {
    tranche.surPosition(position(1))
    await tranche.ecrituresTerminees()
    expect(etat.enregistrement.points).toHaveLength(0)
  })

  it('refuse un point hors de la Terre, sans rien écrire', async () => {
    tranche.actions.demarrerSortie()
    tranche.surPosition({
      coords: { longitude: 999, latitude: 45, accuracy: 8, altitude: null },
      timestamp: T0,
    } as GeolocationPosition)
    await tranche.ecrituresTerminees()
    expect(etat.enregistrement.points).toHaveLength(0)
    expect(await base.compterPointsEnregistres()).toBe(0)
  })
})

describe('l’erreur de géolocalisation', () => {
  /**
   * Ce qui a été marché a été écrit : on ne jette rien. La sortie passe en
   * pause, comme après un onglet tué, et attend.
   */
  it('met la sortie en pause quand la localisation est refusée, sans rien perdre', async () => {
    await marcher(3)
    horloge = T0 + 20_000
    tranche.surErreurGeo({ code: 1, message: '' } as GeolocationPositionError)
    await tranche.ecrituresTerminees()

    expect(etat.enregistrement.etat).toBe('pause')
    expect(etat.enregistrement.points).toHaveLength(3)
    expect(etat.sortieErreur).toMatch(/refusée/i)
    expect(await base.compterPointsEnregistres()).toBe(3)
  })

  /*
    Signal perdu ou délai dépassé : l'ordinaire d'un sous-bois. La sortie
    passait en pause et y restait jusqu'à ce qu'on touche « Reprendre » —
    deux heures de marche, dix minutes enregistrées (#913).
  */
  it.each([2, 3])(
    'continue d’enregistrer quand le signal manque un instant (code %i)',
    async (code) => {
      await marcher(3)
      tranche.surErreurGeo({ code, message: '' } as GeolocationPositionError)
      await tranche.ecrituresTerminees()

      expect(etat.enregistrement.etat).toBe('enregistrement')
      expect(etat.enregistrement.points).toHaveLength(3)
      expect(etat.sortieErreur).toMatch(/l’enregistrement continue/i)
    },
  )

  it('se tait quand on met en pause : « l’enregistrement continue » serait faux', async () => {
    await marcher(3)
    tranche.surErreurGeo({ code: 2, message: '' } as GeolocationPositionError)
    tranche.actions.suspendreSortie()

    expect(etat.enregistrement.etat).toBe('pause')
    expect(etat.sortieErreur).toBeNull()
  })

  /*
    La précédente n'existe plus qu'en mémoire, et démarrer a effacé son
    tampon : le conseil de l'exporter reste, quoi qu'il arrive à la suivante
    (#954, #1013). Le rangement échoue avant ou après le départ de celle-ci.
  */
  it.each(['avant', 'après'])(
    'garde « exportez-la » quand le rangement échoue %s le départ de la suivante',
    async (quand) => {
      await marcher(2)
      let ecrire: (ecrite: boolean) => void = () => undefined
      rangement = () =>
        new Promise((r) => {
          ecrire = r
        })
      const fin = tranche.actions.terminerSortie()
      if (quand === 'avant') {
        ecrire(false)
        await fin
      }
      tranche.actions.demarrerSortie()
      ecrire(false)
      await fin
      expect(etat.sortieInterrompue).toBe('non-ecrite')

      horloge += 4000
      tranche.surPosition(position(7))
      tranche.surErreurGeo({ code: 2, message: '' } as GeolocationPositionError)
      expect(etat.sortieErreur).toMatch(/l’enregistrement continue/i)
      tranche.actions.suspendreSortie()
      await tranche.actions.abandonnerSortie()
      expect(etat.sortieInterrompue).toBe('non-ecrite')
    },
  )

  it('retire l’alerte dès qu’une position revient, et reprend le tracé', async () => {
    await marcher(3)
    tranche.surErreurGeo({ code: 2, message: '' } as GeolocationPositionError)
    horloge = T0 + 4000
    tranche.surPosition(position(4))
    await tranche.ecrituresTerminees()

    expect(etat.sortieErreur).toBeNull()
    expect(etat.enregistrement.points).toHaveLength(4)
    expect(await base.compterPointsEnregistres()).toBe(4)
  })

  it('ne touche à rien quand aucune sortie ne tourne', async () => {
    tranche.surErreurGeo({ code: 1, message: '' } as GeolocationPositionError)
    await tranche.ecrituresTerminees()
    expect(etat.enregistrement.etat).toBe('repos')
    expect(etat.sortieErreur).toBeNull()
  })
})

describe('terminer', () => {
  it('range la trace, ferme la veille et vide le tampon', async () => {
    await marcher(4)
    horloge = T0 + 30_000
    await tranche.actions.terminerSortie()

    expect(rangees).toHaveLength(1)
    expect(rangees[0]?.points).toHaveLength(4)
    expect(rangees[0]?.filename).toBe('Sortie enregistrée')
    expect(veilleurs).toEqual([])
    expect(etat.enregistrement.etat).toBe('repos')
    expect(await base.lireEntete()).toBeUndefined()
    expect(await base.compterPointsEnregistres()).toBe(0)
  })

  it('ne range rien quand aucune position n’est arrivée', async () => {
    tranche.actions.demarrerSortie()
    horloge = T0 + 5_000
    await tranche.actions.terminerSortie()
    expect(rangees).toEqual([])
    expect(await base.lireEntete()).toBeUndefined()
  })

  /**
   * Le magasin `tracks` a pour clé `id` (`src/db/database.ts`) : deux sorties
   * sous le même identifiant, et la seconde écrase la première sur le disque.
   * En mémoire les deux restent, donc l'écran en montre deux — la perte
   * n'apparaît qu'au rechargement suivant, quand plus personne ne fait le
   * lien (issue #473).
   */
  it('range deux sorties sous deux identifiants distincts', async () => {
    await marcher(3)
    horloge = T0 + 30_000
    await tranche.actions.terminerSortie()

    horloge = T0 + 3_600_000
    await marcher(3)
    horloge = T0 + 3_630_000
    await tranche.actions.terminerSortie()

    expect(rangees).toHaveLength(2)
    expect(rangees[0]?.id).not.toBe(rangees[1]?.id)
  })

  /**
   * `sortieReprise` allume la bannière « Sortie retrouvée… l'appli s'est
   * arrêtée en cours de route ». Restée levée, elle n'est pas visible tout de
   * suite — l'enregistreur est au repos — mais elle l'est à la sortie
   * suivante, sur une marche toute neuve (issue #473).
   */
  it('ne laisse pas la sortie suivante passer pour une reprise', async () => {
    await marcher(2)
    etat = etatSortieInitial()
    const apres = creerTrancheSortie(ports())
    await apres.reprendreAuDemarrage(base)
    expect(etat.sortieReprise).toBe(true)

    horloge = T0 + 30_000
    await apres.actions.terminerSortie()

    expect(etat.sortieReprise).toBe(false)
  })

  it('se termine aussi depuis la pause : on s’arrête souvent assis', async () => {
    await marcher(2)
    tranche.actions.suspendreSortie()
    await tranche.actions.terminerSortie()
    expect(rangees).toHaveLength(1)
  })
})

describe('terminer une sortie que rien n’a située', () => {
  it.each([0, 1])('%i position : rien n’est rangé, et l’écran le dit', async (n) => {
    tranche.actions.demarrerSortie()
    if (n === 1) tranche.surPosition(position(0))
    await tranche.actions.terminerSortie()
    await tranche.ecrituresTerminees()
    expect(rangees).toEqual([])
    expect(etat.sortieErreur).toMatch(/au moins deux positions/)
    expect(await base.compterPointsEnregistres()).toBe(0)
  })
})

describe('terminer, quand la trace ne peut pas être écrite (#560)', () => {
  /*
    Le tampon était vidé **avant** de ranger la trace, et l'échec du
    rangement avalé par un `catch {}` : mesuré par la revue du 19/10, six
    points sur le disque avant « Terminer », zéro après, aucun message. Une
    sortie de quatre heures n'existait plus qu'en mémoire.
  */
  it('garde le tampon, le dit, et la repropose au démarrage suivant', async () => {
    await marcher(4)
    rangement = () => Promise.resolve(false)
    horloge = T0 + 30_000
    await tranche.actions.terminerSortie()
    await tranche.ecrituresTerminees()

    expect(await base.compterPointsEnregistres()).toBe(4)
    expect(etat.sortieErreur).toMatch(/reproposée/)

    // Le message promet une reprise : on la vérifie avant de l'écrire.
    etat = etatSortieInitial()
    const apres = creerTrancheSortie(ports())
    await apres.reprendreAuDemarrage(base)
    expect(etat.enregistrement.etat).toBe('pause')
    expect(etat.enregistrement.points).toHaveLength(4)
    expect(etat.sortieReprise).toBe(true)
  })

  it('vide le tampon une fois la trace écrite, et pas avant', async () => {
    await marcher(3)
    let ecrire: (ecrite: boolean) => void = () => undefined
    rangement = () =>
      new Promise((r) => {
        ecrire = r
      })
    const fin = tranche.actions.terminerSortie()
    await tranche.ecrituresTerminees()
    expect(await base.compterPointsEnregistres()).toBe(3)

    ecrire(true)
    await fin
    await tranche.ecrituresTerminees()
    expect(await base.compterPointsEnregistres()).toBe(0)
    expect(etat.sortieErreur).toBeNull()
  })

  /*
    Le rangement attend l'appariement, qui peut durer. Une sortie démarrée
    pendant ce temps a déjà effacé l'ancien tampon et commencé à écrire le
    sien : le vidage tardif de la précédente ne doit pas l'emporter.
  */
  it('ne vide pas le tampon d’une sortie démarrée pendant le rangement', async () => {
    await marcher(2)
    let ecrire: (ecrite: boolean) => void = () => undefined
    rangement = () =>
      new Promise((r) => {
        ecrire = r
      })
    horloge = T0 + 10_000
    const fin = tranche.actions.terminerSortie()

    horloge = T0 + 20_000
    tranche.actions.demarrerSortie()
    horloge = T0 + 21_000
    tranche.surPosition(position(21))
    await tranche.ecrituresTerminees()

    ecrire(true)
    await fin
    await tranche.ecrituresTerminees()
    expect(await base.compterPointsEnregistres()).toBe(1)
    expect(await base.lireEntete()).toBeDefined()
  })
})

describe('abandonner', () => {
  it('ne laisse ni trace ni tampon', async () => {
    await marcher(5)
    await tranche.actions.abandonnerSortie()
    expect(rangees).toEqual([])
    expect(etat.enregistrement.etat).toBe('repos')
    expect(veilleurs).toEqual([])
    expect(await base.compterPointsEnregistres()).toBe(0)
    expect(await base.lireEntete()).toBeUndefined()
  })

  /** Le pendant du même oubli côté abandon (issue #473). */
  it('abandonner une reprise ne laisse pas la suivante passer pour une reprise', async () => {
    await marcher(2)
    etat = etatSortieInitial()
    const apres = creerTrancheSortie(ports())
    await apres.reprendreAuDemarrage(base)
    expect(etat.sortieReprise).toBe(true)

    await apres.actions.abandonnerSortie()

    expect(etat.sortieReprise).toBe(false)
  })
})

describe('une position qui n’apporte rien', () => {
  it('ne repose pas l’état et n’écrit pas, pendant une pause', async () => {
    /*
      `ajouterPoint` rend l'enregistrement **inchangé** quand il n'y a rien
      à ajouter — en pause, ou pour un point hors du monde
      (`core/recorder.ts:194`). La garde `suivant === enCours` s'arrête là.

      Ce n'est pas théorique : le suivi de position **reste ouvert pendant
      la pause** (mesuré en #462). Sylvie s'arrête déjeuner, les positions
      continuent d'arriver, et sans cette garde chacune reposerait l'état —
      donc un repeint — et mettrait une écriture en file, pour rien.

      La question porte donc sur le **nombre de poses**, pas sur les points :
      ceux-ci ne bougent pas de toute façon, et une assertion sur eux
      passerait avec ou sans la garde (§1bis).
    */
    await marcher(2)
    tranche.actions.suspendreSortie()
    await tranche.ecrituresTerminees()

    const posesAvant = posesEtat
    const enBaseAvant = await base.compterPointsEnregistres()

    for (let i = 3; i <= 6; i++) {
      horloge = T0 + i * 1000
      tranche.surPosition(position(i))
    }
    await tranche.ecrituresTerminees()

    expect(posesEtat).toBe(posesAvant)
    expect(await base.compterPointsEnregistres()).toBe(enBaseAvant)
  })
})

describe('une écriture qui rate', () => {
  /*
    Ce que promet le commentaire de `pointsEcrits`, et que rien ne
    vérifiait : « le prochain point relira le compte et réécrira ce qui
    manque ».

    C'est le §4bis — une justification qui affirme. Mesurée en muant `??=`
    en `&&=` : le compteur reste à `null`, `pointsAEcrire(e, null)` fait un
    `slice(null)` qui rend **tous** les points, et la sortie entière se
    réécrit par-dessus elle-même. Cinq pas marchés, huit points en base.

    Pour Sylvie, un hoquet de quota au milieu d'une randonnée rendrait une
    trace qui repasse sur elle-même, avec une distance fausse.
  */
  it('ne réécrit que ce qui manque, sans doubler ce qui est déjà là', async () => {
    let rate = false
    const vraie = base
    base = {
      ...vraie,
      ajouterPointsEnregistres: (points) => {
        if (!rate) return vraie.ajouterPointsEnregistres(points)
        rate = false
        return Promise.reject(new Error('quota dépassé (test)'))
      },
    }
    tranche = creerTrancheSortie(ports())

    await marcher(3)
    expect(await vraie.compterPointsEnregistres()).toBe(3)

    // Le quatrième point échoue à s'écrire ; le cinquième doit rattraper.
    rate = true
    horloge = T0 + 4000
    tranche.surPosition(position(4))
    horloge = T0 + 5000
    tranche.surPosition(position(5))
    await tranche.ecrituresTerminees()

    expect(etat.enregistrement.points).toHaveLength(5)
    expect(await vraie.compterPointsEnregistres()).toBe(5)
  })
})

describe('la pause et la reprise', () => {
  it('redemande la veille en reprenant', async () => {
    /*
      Ce test s'appelait « rouvre la veille en reprenant » et ne gardait
      rien : son `toContain('sortie')` passait parce que le veilleur n'avait
      jamais été retiré — `suspendreSortie` ne relâche pas le suivi (#462).
      Vérifié en supprimant la ligne de reprise : 22 tests verts.

      La question se pose donc sur les **demandes**, pas sur l'appartenance.
      Formulée ainsi, elle reste juste le jour où la pause relâchera le
      suivi, si c'est ce qui est décidé.
    */
    await marcher(2)
    tranche.actions.suspendreSortie()
    expect(etat.enregistrement.etat).toBe('pause')
    const avant = demandesDeVeille.length

    horloge = T0 + 60_000
    tranche.actions.poursuivreSortie()

    expect(etat.enregistrement.etat).toBe('enregistrement')
    expect(demandesDeVeille.slice(avant)).toEqual(['relance:sortie'])
    expect(etat.sortieReprise).toBe(false)
  })

  it('garde le suivi ouvert pendant la pause, faute d’avoir tranché', () => {
    /*
      Ce que le code fait aujourd'hui, écrit pour qu'on le voie plutôt que
      pour l'approuver. La sonde de #462 a mesuré que `suspendreSortie` ne
      relâche pas le suivi : une pause d'une heure au sommet garde un
      `watchPosition` haute précision ouvert à ne rien enregistrer.

      L'arbitrage demande deux nombres que personne n'a — le coût d'une heure
      de suivi, et le temps qu'une reprise met à retrouver une position
      correcte. C'est la mesure de batterie de #152, bloquée sur Cédric. Le
      §2 interdit de l'inventer.

      Ce test **n'approuve pas** ce comportement : il le rend visible, et il
      rougira le jour où quelqu'un le changera — ce qui est précisément le
      moment où il faudra relire cette décision.
    */
    tranche.actions.demarrerSortie()
    tranche.actions.suspendreSortie()

    expect(veilleurs).toEqual(['sortie'])
  })

  /*
    Le bandeau « Position introuvable… » est un `role="alert"` : resté
    affiché pendant que l'enregistrement repart, il annonce une panne qui
    n'existe plus (#560).
  */
  it('efface l’alerte GPS en reprenant', async () => {
    await marcher(2)
    tranche.surErreurGeo({ code: 1, message: '' } as GeolocationPositionError)
    expect(etat.sortieErreur).not.toBeNull()

    horloge = T0 + 60_000
    tranche.actions.poursuivreSortie()

    expect(etat.enregistrement.etat).toBe('enregistrement')
    expect(etat.sortieErreur).toBeNull()
  })

  it('ne rouvre pas la veille si la reprise n’a pas eu lieu', () => {
    tranche.actions.poursuivreSortie()
    expect(veilleurs).toEqual([])
  })
})

describe('la reprise au démarrage', () => {
  it('retrouve une sortie interrompue, en pause, avec ses points', async () => {
    await marcher(5)

    // Une nouvelle tranche, comme après un rechargement : la mémoire est
    // partie, le disque est resté.
    etat = etatSortieInitial()
    const apres = creerTrancheSortie(ports())
    await apres.reprendreAuDemarrage(base)

    expect(etat.enregistrement.etat).toBe('pause')
    expect(etat.enregistrement.points).toHaveLength(5)
    expect(etat.sortieReprise).toBe(true)
  })

  /**
   * Après une reprise, le compteur de points déjà écrits doit valoir ce que
   * le disque contient. S'il repartait de zéro, le premier point suivant
   * réécrirait toute la sortie — et l'historique compterait deux fois ce
   * qu'on a marché.
   */
  it('ne réécrit pas ce que le disque contient déjà', async () => {
    await marcher(5)
    etat = etatSortieInitial()
    const apres = creerTrancheSortie(ports())
    await apres.reprendreAuDemarrage(base)

    apres.actions.poursuivreSortie()
    horloge = T0 + 90_000
    apres.surPosition(position(6))
    await apres.ecrituresTerminees()

    expect(await base.compterPointsEnregistres()).toBe(6)
  })

  it('ne s’impose pas à une sortie déjà démarrée pendant l’ouverture', async () => {
    await marcher(5)
    etat = etatSortieInitial()
    const apres = creerTrancheSortie(ports())
    apres.actions.demarrerSortie()
    await apres.reprendreAuDemarrage(base)

    expect(etat.sortieReprise).toBe(false)
    expect(etat.enregistrement.points).toHaveLength(0)
  })

  it('ne trouve rien à reprendre sur une base neuve', async () => {
    await tranche.reprendreAuDemarrage(base)
    expect(etat.enregistrement.etat).toBe('repos')
    expect(etat.sortieReprise).toBe(false)
  })

  it('ne trouve rien à reprendre quand l’en-tête ne décrit rien à reprendre', async () => {
    // `if (!tete) return` protège l'absence totale d'en-tête ; ce cas-ci est
    // différent — l'en-tête existe mais décrit un enregistreur « vide »
    // (`demarreA: null`), que `reprendreApresInterruption` rend `null` à son
    // tour.
    await base.ecrireEntete(entete(enregistreurVide(), T0))
    await tranche.reprendreAuDemarrage(base)
    expect(etat.enregistrement.etat).toBe('repos')
    expect(etat.sortieReprise).toBe(false)
  })

  it('n’empêche pas l’application d’ouvrir quand le tampon est illisible', async () => {
    const cassee = {
      ...base,
      lireEntete: () => Promise.reject(new Error('base fermée')),
    } as unknown as SentiersDb
    await expect(tranche.reprendreAuDemarrage(cassee)).resolves.toBeUndefined()
    expect(etat.enregistrement.etat).toBe('repos')
  })
})

describe('démarrer avant que l’ancienne sortie ait été relue (#1000)', () => {
  /** Une application rouverte après que le système l'a fermée en marche. */
  async function rouvrir(): Promise<TrancheSortie> {
    await marcher(4)
    etat = etatSortieInitial()
    const apres = creerTrancheSortie(ports())
    apres.attendreLeTampon()
    horloge = T0 + 60_000
    return apres
  }

  it('range l’ancienne avec les autres au lieu de l’effacer, et le dit', async () => {
    const apres = await rouvrir()
    apres.actions.demarrerSortie()
    await apres.reprendreAuDemarrage(base)
    await apres.ecrituresTerminees()
    expect(rangees.map((t) => t.points.length)).toEqual([4])
    expect(etat.enregistrement.etat).toBe('enregistrement')
    expect(etat.sortieReprise).toBe(false)
    expect(etat.sortieInterrompue).toBe('rangee')
  })

  it('écrit la nouvelle depuis son premier point', async () => {
    const apres = await rouvrir()
    apres.actions.demarrerSortie()
    for (let i = 100; i < 102; i++) apres.surPosition(position(i))
    await apres.reprendreAuDemarrage(base)
    await apres.ecrituresTerminees()
    const enBase = await base.lirePointsEnregistres()
    expect(enBase.map((p) => p.instant)).toEqual([T0 + 100_000, T0 + 101_000])
    expect((await base.lireEntete())?.demarreA).toBe(T0 + 60_000)
  })

  it('ne la repropose pas par-dessus une sortie démarrée puis terminée', async () => {
    const apres = await rouvrir()
    apres.actions.demarrerSortie()
    const fini = apres.actions.terminerSortie()
    await apres.reprendreAuDemarrage(base)
    await fini
    expect(rangees.map((t) => t.points.length)).toEqual([4])
    expect(etat.enregistrement.etat).toBe('repos')
  })

  it('ne range pas deux fois une sortie finie avant l’ouverture de la base', async () => {
    const apres = creerTrancheSortie(ports())
    apres.attendreLeTampon()
    rangement = () => Promise.resolve(false)
    apres.actions.demarrerSortie()
    for (let i = 1; i < 4; i++) apres.surPosition(position(i))
    await apres.actions.terminerSortie()
    await apres.reprendreAuDemarrage(base)
    await apres.ecrituresTerminees()
    expect((await base.listTracks()).map((t) => t.points.length)).toEqual([3])
    expect(await base.compterPointsEnregistres()).toBe(0)
    expect(await base.lireEntete()).toBeUndefined()
  })

  it('le dit quand cette sortie-là ne s’écrit pas non plus', async () => {
    base = { ...base, saveTrack: () => Promise.reject(new Error('quota dépassé (test)')) }
    const apres = creerTrancheSortie(ports())
    apres.attendreLeTampon()
    rangement = () => Promise.resolve(false)
    apres.actions.demarrerSortie()
    for (let i = 1; i < 4; i++) apres.surPosition(position(i))
    await apres.actions.terminerSortie()
    await apres.reprendreAuDemarrage(base)
    await apres.ecrituresTerminees()
    expect(etat.sortieErreur).toMatch(/exportez-la en GPX/)
  })

  it('écrit encore quand la retenue est demandée deux fois', async () => {
    const apres = await rouvrir()
    apres.attendreLeTampon()
    apres.actions.demarrerSortie()
    await apres.reprendreAuDemarrage(base)
    await apres.ecrituresTerminees()
    expect((await base.lireEntete())?.demarreA).toBe(T0 + 60_000)
  })

  it('dit quand l’ancienne n’a pas pu être écrite', async () => {
    const apres = await rouvrir()
    rangement = () => Promise.resolve(false)
    apres.actions.demarrerSortie()
    await apres.reprendreAuDemarrage(base)
    expect(etat.sortieInterrompue).toBe('non-ecrite')
  })

  it('dit que l’ancienne n’a pas pu être relue, au lieu de l’effacer sans un mot (#1012)', async () => {
    const apres = await rouvrir()
    apres.actions.demarrerSortie()
    await apres.reprendreAuDemarrage({
      ...base,
      lirePointsEnregistres: () => Promise.reject(new Error('illisible (test)')),
    })
    expect(etat.sortieInterrompue).toBe('illisible')
    expect(etat.enregistrement.etat).toBe('enregistrement')
  })

  it('retire l’avis quand le rattrapage du démarrage a fini par l’écrire (#1012)', async () => {
    const apres = await rouvrir()
    rangement = () => Promise.resolve(false)
    apres.actions.demarrerSortie()
    await apres.reprendreAuDemarrage(base)
    expect(etat.sortieInterrompue).toBe('non-ecrite')
    apres.traceRattrapee('une-autre')
    expect(etat.sortieInterrompue).toBe('non-ecrite')
    apres.traceRattrapee(rangees[0]?.id ?? '')
    expect(etat.sortieInterrompue).toBeNull()
  })

  it('retire aussi l’alerte d’une sortie finie avant l’ouverture, et son tampon (#1012)', async () => {
    const saine = base
    base = { ...base, saveTrack: () => Promise.reject(new Error('quota dépassé (test)')) }
    const apres = creerTrancheSortie(ports())
    apres.attendreLeTampon()
    rangement = () => Promise.resolve(false)
    apres.actions.demarrerSortie()
    for (let i = 1; i < 4; i++) apres.surPosition(position(i))
    await apres.actions.terminerSortie()
    await apres.reprendreAuDemarrage(base)
    await apres.ecrituresTerminees()
    expect(etat.sortieErreur).not.toBeNull()
    expect(await saine.lireEntete()).toBeDefined()

    apres.traceRattrapee(rangees[0]?.id ?? '')
    await apres.ecrituresTerminees()
    expect(etat.sortieErreur).toBeNull()
    // Sinon la même sortie serait rangée, puis reproposée au lancement suivant.
    expect(await saine.lireEntete()).toBeUndefined()
  })

  it('le dit aussi quand on démarre après une relecture ratée (relecture)', async () => {
    const apres = await rouvrir()
    await apres.reprendreAuDemarrage({
      ...base,
      lirePointsEnregistres: () => Promise.reject(new Error('illisible (test)')),
    })
    expect(etat.sortieInterrompue).toBeNull()
    apres.actions.demarrerSortie()
    expect(etat.sortieInterrompue).toBe('illisible')
  })

  it('le dit aussi quand c’est l’en-tête qui ne se lit pas, s’il reste des points', async () => {
    const illisible = { ...base, lireEntete: () => Promise.reject(new Error('illisible (test)')) }
    const apres = await rouvrir()
    apres.actions.demarrerSortie()
    await apres.reprendreAuDemarrage(illisible)
    expect(etat.sortieInterrompue).toBe('illisible')
  })

  it('retire l’avis de l’une quand l’autre s’est écrite d’elle-même', async () => {
    const apres = await rouvrir()
    rangement = () => Promise.resolve(false)
    apres.actions.demarrerSortie()
    for (let i = 100; i < 103; i++) apres.surPosition(position(i))
    const fini = apres.actions.terminerSortie()
    await apres.reprendreAuDemarrage(base)
    await fini
    await apres.ecrituresTerminees()
    expect(etat.sortieInterrompue).toBe('non-ecrite')
    apres.traceRattrapee(`sortie-${String(T0)}`)
    expect(etat.sortieInterrompue).toBeNull()
  })

  /** A interrompue, B démarrée avant la lecture ; le disque refuse les deux. */
  async function deuxRefusees(finie: 'avant' | 'après') {
    const saine = base
    const apres = await rouvrir()
    base = { ...saine, saveTrack: () => Promise.reject(new Error('quota dépassé (test)')) }
    rangement = () => Promise.resolve(false)
    apres.actions.demarrerSortie()
    for (let i = 100; i < 103; i++) apres.surPosition(position(i))
    const fini = finie === 'avant' ? apres.actions.terminerSortie() : null
    await apres.reprendreAuDemarrage(base)
    await (fini ?? apres.actions.terminerSortie())
    await apres.ecrituresTerminees()
    const [a, b] = [`sortie-${String(T0)}`, `sortie-${String(T0 + 60_000)}`]
    expect(rangees.map((t) => t.id).sort()).toEqual([a, b].sort())
    return { apres, saine, a, b }
  }

  it('rattraper l’une n’efface pas le tampon de l’autre (relecture)', async () => {
    const { apres, saine, a } = await deuxRefusees('après')
    expect(await saine.compterPointsEnregistres()).toBe(3)
    apres.traceRattrapee(a)
    await apres.ecrituresTerminees()
    expect(await saine.compterPointsEnregistres()).toBe(3)
    expect(etat.sortieErreur).not.toBeNull()
  })

  it('rattraper l’autre ne dit pas la première rangée (relecture)', async () => {
    const { apres, saine, a, b } = await deuxRefusees('avant')
    apres.traceRattrapee(b)
    await apres.ecrituresTerminees()
    expect(await saine.compterPointsEnregistres()).toBe(0)
    expect(etat.sortieInterrompue).toBe('non-ecrite')
    apres.traceRattrapee(a)
    expect(etat.sortieInterrompue).toBeNull()
    expect(etat.sortieErreur).toBeNull()
  })

  it('n’attend pas pour toujours quand il n’y a pas de base', async () => {
    const apres = await rouvrir()
    apres.actions.demarrerSortie()
    await apres.reprendreAuDemarrage(null)
    await apres.ecrituresTerminees()
    expect(etat.enregistrement.etat).toBe('enregistrement')
  })
})

describe('sans stockage local', () => {
  it('laisse la sortie se dérouler en mémoire', async () => {
    base = null as unknown as SentiersDb
    const sansBase = creerTrancheSortie({ ...ports(), base: () => null })
    sansBase.actions.demarrerSortie()
    sansBase.surPosition(position(1))
    sansBase.surPosition(position(2))
    await sansBase.ecrituresTerminees()
    expect(etat.enregistrement.points).toHaveLength(2)
    await sansBase.actions.terminerSortie()
    expect(rangees).toHaveLength(1)
  })
})

describe('le disque refuse la sortie en cours (#1003)', () => {
  /** Une base dont on coupe et rétablit les écritures de la sortie. */
  function disqueQuiRefuse(refuse: () => boolean): SentiersDb {
    const vraie = base
    const ou = <T>(ecrire: (v: T) => Promise<void>) => (v: T) =>
      refuse() ? Promise.reject(new Error('quota dépassé (test)')) : ecrire(v)
    base = {
      ...vraie,
      ecrireEntete: ou((v) => vraie.ecrireEntete(v)),
      ajouterPointsEnregistres: ou((v) => vraie.ajouterPointsEnregistres(v)),
    }
    tranche = creerTrancheSortie(ports())
    return vraie
  }
  async function terminerSansPlace() {
    rangement = () => Promise.resolve(false)
    horloge = T0 + 30_000
    await tranche.actions.terminerSortie()
    await tranche.ecrituresTerminees()
  }
  async function relancer() {
    etat = etatSortieInitial()
    await creerTrancheSortie(ports()).reprendreAuDemarrage(base)
  }

  it('le dit pendant la sortie, et ne promet pas de la reproposer', async () => {
    disqueQuiRefuse(() => true)
    await marcher(4)
    expect(etat.disqueRefuse).toBe(true)

    await terminerSansPlace()
    expect(etat.disqueRefuse).toBe(false)
    expect(etat.sortieErreur).not.toMatch(/reproposée/)
    expect(etat.sortieErreur).toMatch(/en GPX/)
    // Et c'est vrai : il n'y a rien à reproposer.
    await relancer()
    expect(etat.enregistrement.etat).toBe('repos')
  })

  it('se tait dès que la place revient, en-tête comprise', async () => {
    let plein = true
    disqueQuiRefuse(() => plein)
    await marcher(3)
    expect(etat.disqueRefuse).toBe(true)

    plein = false
    tranche.surPosition(position(4))
    await tranche.ecrituresTerminees()
    expect(etat.disqueRefuse).toBe(false)
    // L'en-tête avait été refusée au départ : sans elle, rien ne se relit.
    await relancer()
    expect(etat.enregistrement.points).toHaveLength(4)
  })

  it('retente à la fin, et promet la reprise si tout y est', async () => {
    let plein = false
    disqueQuiRefuse(() => plein)
    await marcher(3)
    plein = true
    tranche.surPosition(position(4))
    await tranche.ecrituresTerminees()
    expect(etat.disqueRefuse).toBe(true)

    plein = false
    await terminerSansPlace()
    expect(etat.sortieErreur).toMatch(/reproposée/)
    await relancer()
    expect(etat.enregistrement.points).toHaveLength(4)
  })

  /*
    Une autre sortie démarrée puis finie pendant que la première se range :
    `garder` se croyait encore chez lui, et ajoutait au tampon des points qui
    n'étaient pas de la même marche.
  */
  it.each(['abandonnée', 'terminée'])(
    'ne mêle pas une sortie à la suivante, déjà %s',
    async (issue) => {
      await marcher(4)
      let ecrire: (ecrite: boolean) => void = () => undefined
      rangement = () =>
        new Promise((r) => {
          ecrire = r
        })
      const fin = tranche.actions.terminerSortie()
      const refuserLaPremiere = ecrire

      rangement = () => Promise.resolve(false)
      horloge = T0 + 100_000
      tranche.actions.demarrerSortie()
      for (const i of [101, 102]) {
        horloge = T0 + i * 1000
        tranche.surPosition(position(i))
      }
      if (issue === 'abandonnée') await tranche.actions.abandonnerSortie()
      else await tranche.actions.terminerSortie()

      refuserLaPremiere(false)
      await fin
      await tranche.ecrituresTerminees()
      expect(await base.compterPointsEnregistres()).toBe(issue === 'abandonnée' ? 0 : 2)
      expect(etat.sortieErreur).toMatch(/exportez-la en GPX/)
    },
  )

  it('n’écrit pas une sortie par-dessus celle que le disque a refusé d’effacer', async () => {
    await marcher(3)
    let refuse = true
    const vraie = base
    base = {
      ...vraie,
      effacerEnregistrement: () =>
        refuse
          ? Promise.reject(new Error('quota dépassé (test)'))
          : vraie.effacerEnregistrement(),
    }
    await tranche.actions.terminerSortie()
    tranche.actions.demarrerSortie()
    await tranche.ecrituresTerminees()
    expect(etat.disqueRefuse).toBe(true)

    refuse = false
    horloge = T0 + 60_000
    tranche.surPosition(position(60))
    await tranche.ecrituresTerminees()
    expect(etat.disqueRefuse).toBe(false)
    expect(await vraie.compterPointsEnregistres()).toBe(1)
  })
})

describe('sans stockage, une sortie finie trop tôt se dit (#1012)', () => {
  it('annonce qu’elle n’est pas gardée', async () => {
    const poses: Partial<EtatSortie>[] = []
    const ports = {
      lire: () => etatSortieInitial(),
      poser: (p: Partial<EtatSortie>) => poses.push(p),
      base: () => null,
    } as unknown as PortsSortie
    expect(await rangerApresCoup({} as Track, ports)).toBe('refusee')
    expect(poses[0]?.sortieErreur).toMatch(/exportez-la en GPX/)
  })
})
