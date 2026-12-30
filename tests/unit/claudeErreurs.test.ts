import { beforeEach, describe, expect, it, vi } from 'vitest'

/**
 * Ce que la personne lit quand Claude ne rend pas un texte : chaque échec a
 * sa phrase, et une réponse refusée, coupée ou vide ne s'affiche pas.
 */
const create = vi.fn()

vi.mock('@anthropic-ai/sdk', () => {
  class APIError extends Error {
    status?: number
  }
  return {
    default: class {
      static APIError = APIError
      static AuthenticationError = class extends APIError {}
      static PermissionDeniedError = class extends APIError {}
      static RateLimitError = class extends APIError {}
      static APIConnectionError = class extends APIError {}
      beta = { messages: { create } }
    },
  }
})

const reponse = (stop_reason: string, content: unknown[] = [], model = 'claude-opus-5-5') => ({
  model,
  stop_reason,
  content,
  usage: { input_tokens: 100, output_tokens: 10 },
})
const texte = (t: string) => ({ type: 'text', text: t })

const charger = () => import('../../src/lib/claude.ts')
const demander = async () => (await charger()).repondre('cle', 'consigne', 'question', [], () => ({}))
const ecrire = async () => (await charger()).rediger('cle', 'consigne', 'message')

/** Le plafond des demandes compte dans le stockage : un neuf par test. */
beforeEach(() => {
  create.mockReset()
  vi.resetModules()
  const donnees = new Map<string, string>()
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => donnees.get(k) ?? null,
    setItem: (k: string, v: string) => donnees.set(k, v),
    removeItem: (k: string) => donnees.delete(k),
  })
})

describe('chaque échec de l’API a sa phrase', () => {
  const cas = [
    ['AuthenticationError', /refuse cette clé/],
    ['PermissionDeniedError', /n’a pas accès/],
    ['RateLimitError', /réessayez plus tard/],
    ['APIConnectionError', /êtes-vous en ligne/],
  ] as const

  it.each(cas)('%s', async (nom, attendu) => {
    const { default: Sdk } = await import('@anthropic-ai/sdk')
    const Erreur = (Sdk as unknown as Record<string, new () => Error>)[nom]
    create.mockRejectedValue(new Erreur!())
    await expect(ecrire()).rejects.toThrow(attendu)
    await expect(demander()).rejects.toThrow(attendu)
  })

  it('une autre erreur de l’API dit son statut, ou qu’il manque', async () => {
    const { default: Sdk } = await import('@anthropic-ai/sdk')
    const APIError = (Sdk as unknown as { APIError: new () => Error & { status?: number } }).APIError
    create.mockRejectedValueOnce(Object.assign(new APIError(), { status: 500 })).mockRejectedValueOnce(new APIError())
    await expect(ecrire()).rejects.toThrow('(500)')
    await expect(ecrire()).rejects.toThrow('(?)')
  })

  it('ce qui ne vient pas de l’API reste une phrase', async () => {
    create.mockRejectedValue(new Error('boum'))
    await expect(ecrire()).rejects.toThrow('La demande n’a pas abouti.')
  })
})

describe('rediger', () => {
  it('rend le texte, le modèle et son coût', async () => {
    create.mockResolvedValue(reponse('end_turn', [texte('Bonjour'), { type: 'thinking' }]))
    const r = await ecrire()
    expect(r.texte).toBe('Bonjour')
    expect(r.coutDollars).not.toBeNull()
  })

  it.each([
    ['refusal', /décliné/],
    ['max_tokens', /coupée/],
  ])('n’affiche rien sur %s', async (arret, attendu) => {
    create.mockResolvedValue(reponse(arret, [texte('12 k')]))
    await expect(ecrire()).rejects.toThrow(attendu)
  })
})

describe('repondre', () => {
  it.each([
    ['refusal', /décliné/],
    ['max_tokens', /coupée/],
    ['end_turn', /n’a rien répondu/],
  ])('n’affiche rien sur %s', async (arret, attendu) => {
    create.mockResolvedValue(reponse(arret))
    await expect(demander()).rejects.toThrow(attendu)
  })

  it('reprend après une pause, et rend le texte', async () => {
    create
      .mockResolvedValueOnce(reponse('pause_turn'))
      .mockResolvedValueOnce(reponse('end_turn', [texte('Voilà'), { type: 'thinking' }]))
    expect((await demander()).texte).toBe('Voilà')
  })

  it('ne chiffre pas le coût dès qu’un tour vient d’un modèle sans tarif', async () => {
    const appel = { type: 'tool_use', id: 'a', name: 'x', input: {} }
    create
      .mockResolvedValueOnce(reponse('tool_use', [appel], 'claude-inconnu'))
      .mockResolvedValueOnce(reponse('end_turn', [texte('ok')]))
    expect((await demander()).coutDollars).toBeNull()
  })

  it('s’arrête après six tours sans conclusion', async () => {
    create.mockResolvedValue(reponse('tool_use', [{ type: 'tool_use', id: 'a', name: 'x', input: {} }]))
    await expect(demander()).rejects.toThrow(/n’a pas conclu/)
    expect(create).toHaveBeenCalledTimes(6)
  })

  it('au-delà du plafond, rien ne part', async () => {
    create.mockResolvedValue(reponse('end_turn', [texte('ok')]))
    // Le journal confond deux demandes du même instant : on avance l'horloge.
    let instant = Date.now()
    const horloge = vi.spyOn(Date, 'now').mockImplementation(() => (instant += 1000))
    for (let i = 0; i < 10; i++) await ecrire()
    await expect(ecrire()).rejects.toThrow(/10 demandes/)
    expect(create).toHaveBeenCalledTimes(10)
    horloge.mockRestore()
  })
})
