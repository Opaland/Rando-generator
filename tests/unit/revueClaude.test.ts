import { describe, it, expect } from 'vitest'
import { validerConstats, commentaire, type Constat } from '../../scripts/revue/constats.ts'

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
    expect(rejets).toBe(0)
  })

  it('écarte un constat sur un fichier que la PR ne touche pas', () => {
    // Le modèle ne voit que le diff : un fichier hors du diff est inventé,
    // ou soufflé par un texte de la PR.
    const { constats, rejets } = validerConstats({ constats: [bon({ fichier: '.github/x.yml' })] }, FICHIERS)
    expect(constats).toEqual([])
    expect(rejets).toBe(1)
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
      expect(validerConstats({ constats: [fautif] }, FICHIERS).rejets).toBe(1)
    }
  })

  /*
    Relecture adverse de #714 : le nom du fichier vient de l'auteur de la PR,
    et git accepte backticks, crochets et `@`. Cité tel quel, il fermait le
    bloc de code du commentaire — mention et lien redevenaient actifs.
  */
  it('écarte un nom de fichier qui pourrait agir une fois posté', () => {
    for (const nom of ['a`@octocat` [x](https://evil.example).txt', 'b<i>.ts', 'c\nd.ts', 'e@f.ts']) {
      expect(validerConstats({ constats: [bon({ fichier: nom })] }, [nom]).rejets).toBe(1)
    }
  })

  it('écarte un texte trop long plutôt que de le couper', () => {
    const { rejets } = validerConstats({ constats: [bon({ constat: 'x'.repeat(801) })] }, FICHIERS)
    expect(rejets).toBe(1)
  })

  it('ne garde pas plus de quinze constats, et compte le reste comme écarté', () => {
    const vingt = Array.from({ length: 20 }, (_, i) => bon({ ligne: i + 1 }))
    const { constats, rejets } = validerConstats({ constats: vingt }, FICHIERS)
    expect(constats).toHaveLength(15)
    expect(rejets).toBe(5)
  })

  it('rend rien, sans lever, sur une réponse qui n’a pas la forme attendue', () => {
    for (const brut of [null, 'texte', {}, { constats: 'x' }, []]) {
      expect(validerConstats(brut, FICHIERS)).toEqual({ constats: [], rejets: 0, illisible: true })
    }
  })
})

describe('commentaire', () => {
  const meta = { modele: 'claude-opus-5-5', coutDollars: 1.234, pr: 42 }

  it('nomme chaque constat par fichier et ligne, avec sa gravité et son scénario', () => {
    const texte = commentaire([bon()], 0, meta)
    expect(texte).toContain('`src/core/a.ts:12`')
    expect(texte).toContain('important')
    expect(texte).toContain('La garde est inversée.')
    expect(texte).toContain('Une zone vide rend 100 %.')
    expect(texte).toContain('claude-opus-5-5')
    expect(texte).toContain('1,23 $')
  })

  it('dit quand rien n’a été trouvé, et combien de constats ont été écartés', () => {
    const texte = commentaire([], 3, meta)
    expect(texte).toContain('Aucun constat')
    expect(texte).toContain('3 constats écartés')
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
    const texte = commentaire([piege], 0, meta)
    expect(texte).not.toMatch(/@octocat/)
    expect(texte).not.toContain('<img')
    expect(texte).not.toContain('```fin')
    expect(texte).not.toContain('](javascript:')
  })

  it('ne laisse pas une entité HTML redevenir une mention', () => {
    const texte = commentaire([bon({ constat: 'Voir &#64;octocat' })], 0, meta)
    expect(texte).not.toContain('&#64;')
  })

  it('ne laisse pas une adresse nue devenir un lien', () => {
    const texte = commentaire([bon({ constat: 'Voir https://evil.example et www.evil.example' })], 0, meta)
    expect(texte).not.toContain('https://evil')
    expect(texte).not.toContain('www.evil')
  })

  it('n’affiche pas de coût quand le modèle qui a répondu n’a pas de tarif connu', () => {
    expect(commentaire([], 0, { ...meta, coutDollars: null })).toContain('coût non connu')
  })
})
