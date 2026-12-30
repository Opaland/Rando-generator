import { describe, it, expect } from 'vitest'
import claudeTs from '../../src/lib/claude.ts?raw'
import controle from '../../scripts/claude-reel.mjs?raw'
import flux from '../../.github/workflows/claude-reel.yml?raw'
import { verdictDe, etatGlobal, coutDuPassage, masquerLaCle } from '../../scripts/claude-reel/verdict.ts'
import { parametresClaude, MODELE_CLAUDE, coutEnDollars } from '../../src/core/redactionClaude.ts'

/*
  #719 — le contrôle réel des appels à Claude. Deux choses à garder : que
  le contrôle envoie **les paramètres mêmes** de l'application (sinon il
  éprouverait une autre requête que celle des gens), et qu'il trie juste ce
  que l'API rend.
*/
/** Le code sans ses commentaires : un appel cité dans un commentaire ne compte pas. */
const sansCommentaires = (source: string) =>
  source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '')

describe('une seule source pour les paramètres des appels (§4ter)', () => {
  it('l’application les prend dans parametresClaude, pour ses deux usages', () => {
    expect(sansCommentaires(claudeTs).match(/\.\.\.parametresClaude\(\)/g)).toHaveLength(2)
    // Aucune copie restée en dur à côté.
    expect(claudeTs).not.toMatch(/betas:|fallbacks:|output_config:|max_tokens:|model:/)
  })

  it('le contrôle réel les prend au même endroit', () => {
    expect(sansCommentaires(controle)).toMatch(/messages\.create\(\s*\{\s*\.\.\.parametresClaude\(\),/)
    expect(controle).not.toMatch(/betas:|fallbacks:|output_config:|max_tokens:|model:/)
  })

  it('éprouve le guide de sortie avec ses outils et sa consigne, pas une copie', () => {
    const code = sansCommentaires(controle)
    expect(code).toMatch(/system: CONSIGNE_GUIDE,/)
    expect(code).toMatch(/tools: OUTILS_DU_GUIDE,/)
  })

  it('demande le modèle dont le tarif est connu', () => {
    const p = parametresClaude()
    expect(p.model).toBe(MODELE_CLAUDE)
    expect(coutEnDollars(p.model, { input_tokens: 1 })).not.toBeNull()
  })

  it('rend un objet neuf à chaque appel : un usage ne modifie pas l’autre', () => {
    const a = parametresClaude()
    a.betas.push('autre')
    expect(parametresClaude().betas).not.toContain('autre')
  })
})

const reussi = {
  stopReason: 'end_turn',
  arretsAttendus: ['end_turn'],
  texte: 'Prêt.',
  modele: MODELE_CLAUDE,
  cout: 0.001,
}

describe('verdictDe', () => {
  it('vert quand l’appel aboutit avec un texte, un modèle et un tarif', () => {
    expect(verdictDe(reussi).etat).toBe('vert')
  })

  it('vert pour un appel d’outil quand c’est l’arrêt attendu', () => {
    const outil = { ...reussi, stopReason: 'tool_use', arretsAttendus: ['tool_use', 'end_turn'], texte: '', appelsDOutil: 1 }
    expect(verdictDe(outil).etat).toBe('vert')
  })

  it('ignore une API surchargée ou injoignable : elle ne dit rien de la requête', () => {
    for (const statut of [429, 500, 529]) expect(verdictDe({ statut, arretsAttendus: [] }).etat).toBe('ignore')
    expect(verdictDe({ erreur: 'ETIMEDOUT', arretsAttendus: [] }).etat).toBe('ignore')
  })

  it('rouge quand l’API refuse la requête : bêta, paramètre, modèle ou clé', () => {
    for (const statut of [400, 401, 403, 404]) {
      const v = verdictDe({ statut, arretsAttendus: [] })
      expect(v.etat).toBe('rouge')
      expect(v.motif).toContain(String(statut))
    }
  })

  it('rouge sur un arrêt inattendu, et le nomme', () => {
    const v = verdictDe({ ...reussi, stopReason: 'max_tokens' })
    expect(v.etat).toBe('rouge')
    expect(v.motif).toContain('max_tokens')
  })

  /*
    Relecture adverse de #719 : une clé absente, ou une réponse que le code
    ne lit plus, passaient pour une panne de réseau — le contrôle restait
    « incomplet », vert et sans issue, chaque lundi.
  */
  it('rouge sur un défaut qui n’est pas le réseau : clé absente, réponse illisible', () => {
    const v = verdictDe({ defaut: 'clé ANTHROPIC_API_KEY absente', arretsAttendus: [] })
    expect(v.etat).toBe('rouge')
    expect(v.motif).toContain('clé')
  })

  it('ignore un refus du modèle : la requête, elle, a été acceptée', () => {
    expect(verdictDe({ ...reussi, stopReason: 'refusal' }).etat).toBe('ignore')
  })

  /*
    Revue de passage du 03/12 : `pause_turn` est un arrêt attendu de
    « répondre » — le serveur rend la main, la requête est acceptée —, et
    sa réponse est souvent vide. Il tombait dans « ni texte ni appel
    d’outil », rouge, et ouvrait une issue pour une requête acceptée.
  */
  it('vert pour un pause_turn attendu, même sans contenu', () => {
    const pause = { ...reussi, stopReason: 'pause_turn', arretsAttendus: ['tool_use', 'end_turn', 'pause_turn'], texte: '', appelsDOutil: 0 }
    expect(verdictDe(pause)).toEqual({ etat: 'vert', motif: '' })
  })

  it('rouge sans texte ni appel d’outil', () => {
    expect(verdictDe({ ...reussi, texte: '  ' }).etat).toBe('rouge')
  })

  it('rouge quand le modèle qui a répondu n’a pas de tarif connu', () => {
    const v = verdictDe({ ...reussi, modele: 'claude-autre', cout: null })
    expect(v.etat).toBe('rouge')
    expect(v.motif).toContain('claude-autre')
  })
})

describe('etatGlobal', () => {
  it('rouge l’emporte, puis un appel ignoré rend le passage incomplet', () => {
    expect(etatGlobal([{ etat: 'vert' }, { etat: 'rouge' }, { etat: 'ignore' }])).toBe('rouge')
    expect(etatGlobal([{ etat: 'vert' }, { etat: 'ignore' }])).toBe('incomplet')
    expect(etatGlobal([{ etat: 'vert' }, { etat: 'vert' }])).toBe('vert')
  })
})

describe('coutDuPassage', () => {
  it('additionne les appels auxquels l’API a répondu', () => {
    expect(coutDuPassage([{ modele: MODELE_CLAUDE, cout: 0.001 }, { modele: MODELE_CLAUDE, cout: 0.0022 }])).toBe(
      '0,0032 $',
    )
  })

  it('dit « au moins » quand une réponse n’a pas de tarif, au lieu de la compter pour zéro', () => {
    expect(coutDuPassage([{ modele: MODELE_CLAUDE, cout: 0.001 }, { modele: 'claude-autre', cout: null }])).toBe(
      'au moins 0,0010 $ (un modèle sans tarif connu)',
    )
  })

  it('un appel sans réponse ne coûte rien et n’est pas un inconnu', () => {
    expect(coutDuPassage([{}, { modele: MODELE_CLAUDE, cout: 0.001 }])).toBe('0,0010 $')
  })
})

/** Une étape du flux, de son nom à la suivante. */
const etape = (nom: string) => flux.split('- name: ').find((e) => e.startsWith(nom)) ?? ''

describe('le coût de chaque passage est conservé', () => {
  const consigner = etape('Consigner le coût')

  it('quel que soit le verdict, dans le résumé et dans le journal', () => {
    expect(consigner).toContain("if: always() && steps.controle.outputs.etat != ''")
    expect(consigner).toContain('$GITHUB_STEP_SUMMARY')
    expect(consigner).toContain('gh issue comment')
  })

  it('seulement dans un journal écrit par le flux lui-même', () => {
    // Dépôt public : une issue au même titre, ouverte par un tiers, ne doit
    // pas recevoir les rapports.
    expect(consigner).toContain('--author "app/github-actions"')
  })

  it('le coût d’une réponse est retenu avant qu’on la lise', () => {
    const code = sansCommentaires(controle)
    expect(code.indexOf('coutEnDollars(r.model')).toBeGreaterThan(-1)
    expect(code.indexOf('...facture')).toBeGreaterThan(-1)
    expect(code).toMatch(/appel = \{ \.\.\.facture, defaut/)
  })

  it('le message d’une erreur passe par le masque de la clé', () => {
    expect(sansCommentaires(controle)).toContain('masquerLaCle(')
  })

  it('sans la clé', () => {
    expect(consigner).not.toBe('')
    expect(consigner).not.toContain('ANTHROPIC_API_KEY')
  })
})

describe('masquerLaCle', () => {
  it('retire la clé d’un message, même collée avec un retour à la ligne', () => {
    const message = 'Headers.append: "Bearer sk-ant-FAUSSE\nSUITE" is an invalid header value.'
    const masque = masquerLaCle(message, 'sk-ant-FAUSSE\nSUITE')
    expect(masque).not.toContain('FAUSSE')
    expect(masque).not.toContain('SUITE')
    expect(masque).toContain('invalid header value')
  })

  it('retire aussi ce qui a la forme d’une clé, et laisse le reste', () => {
    expect(masquerLaCle('refus de sk-ant-api03-abc_DEF', '')).toBe('refus de ***')
    expect(masquerLaCle('délai dépassé', undefined)).toBe('délai dépassé')
  })
})
