import { describe, it, expect } from 'vitest'
import relire from '../../scripts/revue/relire.mjs?raw'
import {
  validerConstats,
  commentaire,
  consigneDeLongueur,
  LONGUEUR_DEMANDEE,
  TEXTE_MAX,
  CONSTATS_MAX,
  type Constat,
} from '../../scripts/revue/constats.ts'

/*
  La relecture adverse en CI (#714). Le modèle lit le diff d'une PR — du
  texte que n'importe quel auteur de PR écrit — et rend des constats. Rien de
  ce qu'il rend n'est cru sur parole : ce module, exécuté par un job qui n'a
  ni le modèle ni la clé, garde ce qui a la forme d'un constat et neutralise
  ce qui pourrait agir une fois posté sur GitHub.
*/
const FICHIERS = ['src/core/a.ts', 'README.md']

const bon = (champs: Partial<Constat> = {}): Constat => ({
  fichier: 'src/core/a.ts',
  ligne: 12,
  gravite: 'important',
  constat: 'La garde est inversée.',
  scenario: 'Une zone vide rend 100 %.',
  ...champs,
})

describe('validerConstats', () => {
  it('garde un constat bien formé sur un fichier du diff', () => {
    const { constats, rejets } = validerConstats({ constats: [bon()] }, FICHIERS)
    expect(constats).toEqual([bon()])
    expect(rejets).toEqual({})
  })

  it('écarte un constat sur un fichier que la PR ne touche pas', () => {
    // Le modèle ne voit que le diff : un fichier hors du diff est inventé,
    // ou soufflé par un texte de la PR.
    const { constats, rejets } = validerConstats({ constats: [bon({ fichier: '.github/x.yml' })] }, FICHIERS)
    expect(constats).toEqual([])
    expect(rejets).toEqual({ hors_du_diff: 1 })
  })

  it('écarte une ligne qui n’est pas un entier positif, une gravité inconnue, un texte vide', () => {
    for (const fautif of [
      bon({ ligne: 0 }),
      bon({ ligne: 2.5 }),
      { ...bon(), ligne: '12' },
      { ...bon(), gravite: 'critique' },
      bon({ constat: '   ' }),
      bon({ scenario: '' }),
      null,
      'texte',
    ]) {
      expect(validerConstats({ constats: [fautif] }, FICHIERS).rejets).toEqual({ forme: 1 })
    }
  })

  /*
    Relecture adverse de #714 : le nom du fichier vient de l'auteur de la PR,
    et git accepte backticks, crochets et `@`. Cité tel quel, il fermait le
    bloc de code du commentaire — mention et lien redevenaient actifs.
  */
  it('écarte un nom de fichier qui pourrait agir une fois posté', () => {
    for (const nom of ['a`@octocat` [x](https://evil.example).txt', 'b<i>.ts', 'c\nd.ts', 'e@f.ts']) {
      expect(validerConstats({ constats: [bon({ fichier: nom })] }, [nom]).rejets).toEqual({ nom_douteux: 1 })
    }
  })

  it('écarte un texte trop long plutôt que de le couper', () => {
    const { rejets } = validerConstats({ constats: [bon({ scenario: 'x'.repeat(TEXTE_MAX + 1) })] }, FICHIERS)
    expect(rejets).toEqual({ trop_long: 1 })
  })

  /*
    #718 : au premier passage réel (run 46880578244), le seul constat rendu
    — celui qui est devenu #717 — faisait 1 410 caractères, et son scénario
    1 516. La borne de 800 le jetait, sans un mot.
  */
  it('garde un constat détaillé de la longueur de celui qui est devenu #717', () => {
    const detaille = bon({ constat: 'x'.repeat(1410), scenario: 'y'.repeat(1516) })
    const { constats, rejets } = validerConstats({ constats: [detaille] }, FICHIERS)
    expect(constats).toEqual([detaille])
    expect(rejets).toEqual({})
  })

  it('ne garde pas plus de quinze constats, et compte le reste comme écarté', () => {
    const vingt = Array.from({ length: 20 }, (_, i) => bon({ ligne: i + 1 }))
    const { constats, rejets } = validerConstats({ constats: vingt }, FICHIERS)
    expect(constats).toHaveLength(15)
    expect(rejets).toEqual({ au_dela: 5 })
  })

  it('rend rien, sans lever, sur une réponse qui n’a pas la forme attendue', () => {
    for (const brut of [null, 'texte', {}, { constats: 'x' }, []]) {
      expect(validerConstats(brut, FICHIERS)).toEqual({ constats: [], rejets: {}, illisible: true })
    }
  })
})

describe('commentaire', () => {
  const meta = { modele: 'claude-opus-5-5', coutDollars: 1.234, pr: 42 }

  it('nomme chaque constat par fichier et ligne, avec sa gravité et son scénario', () => {
    const texte = commentaire([bon()], {}, meta)
    expect(texte).toContain('`src/core/a.ts:12`')
    expect(texte).toContain('important')
    expect(texte).toContain('La garde est inversée.')
    expect(texte).toContain('Une zone vide rend 100 %.')
    expect(texte).toContain('claude-opus-5-5')
    expect(texte).toContain('1,23 $')
  })

  it('dit quand rien n’a été trouvé, et combien de constats ont été écartés', () => {
    const texte = commentaire([], { forme: 3 }, meta)
    expect(texte).toContain('Aucun constat')
    expect(texte).toContain('3 constats écartés')
  })

  /*
    #718 : « 1 constat écarté par la validation » ne disait pas pourquoi. Le
    commentaire nomme chaque raison et son compte.
  */
  it('dit la raison de chaque rejet, par catégorie', () => {
    const texte = commentaire(
      [],
      { hors_du_diff: 2, nom_douteux: 1, forme: 1, trop_long: 1, au_dela: 3 },
      meta,
    )
    expect(texte).toContain('8 constats écartés')
    expect(texte).toContain('2 sur un fichier hors du diff')
    expect(texte).toContain('1 au nom de fichier douteux')
    expect(texte).toContain('1 de forme invalide')
    expect(texte).toContain(`1 plus long que ${String(TEXTE_MAX)} caractères`)
    expect(texte).toContain('3 au-delà des 15 premiers')
  })

  /*
    Relecture adverse de #718 : quinze constats de 3 000 caractères, deux
    textes chacun, donnaient un commentaire de 90 934 caractères — et
    `inerte` peut quintupler un texte (`&` devient `&amp;`). GitHub refuse un
    commentaire au-delà de 65 536 : le job échouait sans rien poster.
  */
  it('ne dépasse jamais la limite d’un commentaire GitHub, et dit ce qui n’a pas tenu', () => {
    for (const plein of ['x', '&']) {
      const quinze = Array.from({ length: 15 }, (_, i) =>
        bon({ ligne: i + 1, constat: plein.repeat(TEXTE_MAX), scenario: plein.repeat(TEXTE_MAX) }),
      )
      const texte = commentaire(quinze, {}, meta)
      expect(texte.length).toBeLessThanOrEqual(65_536)
      expect(texte).toMatch(/\d+ faute de place dans le commentaire/)
      expect(texte).toContain('`src/core/a.ts:1`')
    }
  })

  it('ne nomme que les raisons rencontrées', () => {
    const texte = commentaire([], { trop_long: 1 }, meta)
    expect(texte).toContain('1 constat écarté')
    expect(texte).not.toContain('hors du diff')
    expect(texte).not.toContain('au-delà des 15')
  })

  /*
    Ce que le modèle écrit finit sur GitHub. Un « @nom » y notifierait un
    compte au hasard ; du HTML ou un bloc de code pourrait déformer le
    commentaire, ou y cacher un lien.
  */
  it('neutralise mentions, HTML et blocs de code venus du modèle', () => {
    const piege = bon({
      constat: 'Voir @octocat <img src=x onerror=1> ```fin``` [clic](javascript:alert(1))',
    })
    const texte = commentaire([piege], {}, meta)
    expect(texte).not.toMatch(/@octocat/)
    expect(texte).not.toContain('<img')
    expect(texte).not.toContain('```fin')
    expect(texte).not.toContain('](javascript:')
  })

  it('ne laisse pas une entité HTML redevenir une mention', () => {
    const texte = commentaire([bon({ constat: 'Voir &#64;octocat' })], {}, meta)
    expect(texte).not.toContain('&#64;')
  })

  it('ne laisse pas une adresse nue devenir un lien', () => {
    const texte = commentaire([bon({ constat: 'Voir https://evil.example et www.evil.example' })], {}, meta)
    expect(texte).not.toContain('https://evil')
    expect(texte).not.toContain('www.evil')
  })

  it('n’affiche pas de coût quand le modèle qui a répondu n’a pas de tarif connu', () => {
    expect(commentaire([], {}, { ...meta, coutDollars: null })).toContain('coût non connu')
  })
})

/*
  #718 : le modèle ne savait pas qu'au-delà d'une longueur son constat serait
  jeté. Le schéma de sortie ne peut pas le dire (`maxLength` n'est pas pris en
  charge par les sorties structurées) : c'est la consigne qui le dit, avec la
  borne même que la validation applique.
*/
describe('consigneDeLongueur', () => {
  /*
    Relecture adverse de #718 : un modèle compte mal ses caractères. La
    consigne demande moins que ce que la validation tolère, pour qu'un texte
    visé juste sous la borne ne soit pas écarté pour quelques caractères.
  */
  it('demande au modèle moins que ce que la validation tolère', () => {
    expect(consigneDeLongueur()).toContain(`${String(LONGUEUR_DEMANDEE)} caractères`)
    expect(LONGUEUR_DEMANDEE).toBeLessThan(TEXTE_MAX)
  })

  it('est dans les consignes que relire.mjs envoie au modèle', () => {
    // Dans le gabarit même de `systeme`, et `systeme` passé en `system:` :
    // un appel déplacé dans un commentaire ou une constante non lue échoue.
    const gabarit = /const systeme = `[^`]*\$\{consigneDeLongueur\(\)\}[^`]*`;/
    expect(relire).toMatch(gabarit)
    expect(relire).toMatch(/^\s*system: systeme,$/m)
  })
})

/*
  Revue de passage du 03/12 : la consigne autorise 15 constats de deux
  textes de 2 500 caractères — environ 75 000 caractères —, et relire.mjs
  demandait 16 000 jetons, réflexion comprise. Une réponse coupée
  (`max_tokens`) est entièrement jetée par publier.mjs : on payait pour
  rien. Le budget se lit dans relire.mjs et se compare à la consigne.
*/
describe('le budget de sortie de la relecture', () => {
  it('tient la longueur que la consigne autorise, avec la réflexion', () => {
    const budget = Number(/max_tokens:\s*([\d_]+)/.exec(relire)?.[1]?.replaceAll('_', ''))
    // Trois caractères par jeton au plus en français (prudent), et autant
    // de jetons encore pour la réflexion : un ordre de grandeur, au jugement.
    const sortieMax = Math.ceil((CONSTATS_MAX * 2 * LONGUEUR_DEMANDEE) / 3)
    expect(budget).toBeGreaterThanOrEqual(sortieMax * 2)
  })
})
