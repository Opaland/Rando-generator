import { describe, it, expect } from 'vitest'
import {
  ZOOMS_TERRAIN,
  RAYON_CORRIDOR_METRES,
  libelleTelechargement,
} from '../../src/core/telechargement.ts'

/**
 * Les tailles passent par `formatOctets`, qui compte en 1024 depuis
 * `Backup.tsx` et `ZonePicker.tsx`. Les entrées de ce fichier sont donc
 * écrites avec ce multiplicateur, et non en octets ronds : une attente
 * posée à la main aurait dit « 2,4 Mo » là où la fonction dit « 2,3 » —
 * c'est l'attente qui aurait été fausse, et le test aurait fait croire à
 * un défaut d'affichage.
 */
const MO = 1024 * 1024

/**
 * Issue #153 — « avec le budget affiché avant de lancer », puis #397.
 *
 * L'issue demandait des mégaoctets. Elle ne les a pas eus pendant trois
 * jours, et pour une bonne raison : personne n'avait mesuré ce que pèse une
 * tuile de la Géoplateforme, et annoncer « environ 40 Mo » aurait été le
 * nombre inventé que CLAUDE.md §2 interdit.
 *
 * **La mesure existe depuis le 29/08** (`docs/MESURE_TUILES.md`), et le
 * bouton annonce donc les deux : un compte de tuiles, qui est exact, et un
 * poids, qui ne l'est pas et le dit.
 *
 * Ce qui est éprouvé ici est la **forme** de cette phrase. Que l'estimation
 * majore la mesure réelle est éprouvé ailleurs, dans
 * `telechargement.test.ts`, là où vit le calcul.
 */

describe('avant de lancer', () => {
  it('annonce le compte exact et le poids approché', () => {
    expect(libelleTelechargement(null, 104, 7 * MO)).toBe(
      'Emporter cette randonnée (104 tuiles, environ 7 Mo)',
    )
  })

  it('se contente du verbe quand il n’y a rien à compter', () => {
    expect(libelleTelechargement(null, 0, 0)).toBe('Emporter cette randonnée')
  })

  it('accorde le singulier', () => {
    expect(libelleTelechargement(null, 1, 60_000)).toBe(
      'Emporter cette randonnée (1 tuile, environ 58 ko)',
    )
  })

  /*
    Une estimation absente n'est pas une estimation nulle. Si le calcul ne
    peut rien dire, le bouton se tait sur le poids plutôt que d'annoncer
    « environ 0 o » — un chiffre faux et rassurant, ce que le §2 range parmi
    les pires.
  */
  it('tait le poids plutôt que d’annoncer zéro', () => {
    expect(libelleTelechargement(null, 104, 0)).toBe(
      'Emporter cette randonnée (104 tuiles)',
    )
  })
})

describe('pendant', () => {
  it('dit où l’on en est, et ce qui est déjà descendu', () => {
    expect(
      libelleTelechargement(
        { faites: 37, total: 104, octets: 2.4 * MO, echecs: 0, fini: false },
        104,
        0,
      ),
    ).toBe('37 / 104 · 2,4 Mo')
  })

  it('reste lisible avant le premier octet', () => {
    expect(
      libelleTelechargement(
        { faites: 0, total: 104, octets: 0, echecs: 0, fini: false },
        104,
        0,
      ),
    ).toBe('0 / 104 · 0 o')
  })
})

describe('après', () => {
  it('dit ce que ça a pesé, une fois pour toutes', () => {
    expect(
      libelleTelechargement(
        { faites: 104, total: 104, octets: 6.1 * MO, echecs: 0, fini: true },
        104,
        0,
      ),
    ).toBe('Emportée · 6,1 Mo')
  })

  /**
   * Une randonnée à laquelle il manque trois tuiles reste emportée — mais
   * on ne le tait pas. Trois carrés gris en montagne valent mieux qu'une
   * surprise, et bien mieux qu'un « terminé » qui ne l'était pas.
   */
  it('ne cache pas ce qui n’est pas descendu', () => {
    expect(
      libelleTelechargement(
        { faites: 104, total: 104, octets: 5.9 * MO, echecs: 3, fini: true },
        104,
        0,
      ),
    ).toBe('Télécharger les 3 éléments manquants')
  })

  /*
    `toContain('1 manquante')` était satisfait par « 1 manquantes » — le
    pluriel contient le singulier. La vague de mutation du 30/08 l'a montré en
    remplaçant la condition d'accord par `false` sans que ce test bronche.

    C'est le §1bis dans sa forme la plus banale : une assertion qui peut
    passer pour une raison qu'on n'a pas voulue n'est pas une assertion.
  */
  it('accorde le singulier', () => {
    expect(
      libelleTelechargement(
        { faites: 10, total: 10, octets: 1_000, echecs: 1, fini: true },
        10,
        0,
      ),
    ).toBe('Télécharger l’élément manquant')
  })
})

describe('les réglages du corridor', () => {
  /**
   * Ces deux nombres décident de **ce qui est téléchargé**, pas de la façon
   * dont un résultat est présenté : ils tombent donc du mauvais côté de la
   * distinction de CLAUDE.md §2, et ils sont posés au jugement faute de
   * mieux. Ce qui est exigible, c'est qu'ils soient écrits, justifiés, et
   * qu'on sache ce qu'ils coûtent — mesuré : 104 tuiles pour 2,3 km de GR.
   */
  it('couvre les zooms où l’on lit un sentier, et pas au-delà', () => {
    expect(ZOOMS_TERRAIN).toEqual([12, 13, 14, 15, 16])
  })

  it('garde un corridor d’un demi-kilomètre de part et d’autre', () => {
    expect(RAYON_CORRIDOR_METRES).toBe(500)
  })
})
