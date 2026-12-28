import { beforeEach, describe, expect, it, vi } from 'vitest'

/**
 * La boucle d'outils avec un outil **final** : son appel est la réponse, il
 * n'y a pas de tour de plus, et ce qu'il a écrit n'entre pas dans les faits
 * contre lesquels ses nombres sont vérifiés.
 */
const create = vi.fn()

vi.mock('@anthropic-ai/sdk', () => ({
  default: class {
    static AuthenticationError = class extends Error {}
    static PermissionDeniedError = class extends Error {}
    static RateLimitError = class extends Error {}
    static APIConnectionError = class extends Error {}
    static APIError = class extends Error {}
    beta = { messages: { create } }
  },
}))

const appel = (id: string, name: string, input: unknown) => ({ type: 'tool_use', id, name, input })
const tour = (content: unknown[]) => ({
  model: 'claude-opus-5-5',
  stop_reason: 'tool_use',
  content,
  usage: { input_tokens: 100, output_tokens: 10 },
})

beforeEach(() => {
  create.mockReset()
})

describe('repondre avec un outil final', () => {
  it('s’arrête à l’appel accepté, et ne compte pas sa propre réponse parmi les faits', async () => {
    const { repondre } = await import('../../src/lib/claude.ts')
    create
      .mockResolvedValueOnce(tour([appel('a', 'chercher', {})]))
      .mockResolvedValueOnce(tour([appel('b', 'finir', { raison: '42 km' })]))
    const r = await repondre('cle', 'consigne', 'question', [], (nom) => ({ de: nom }), 'finir')
    expect(create).toHaveBeenCalledTimes(2)
    expect(r.finale).toEqual({ raison: '42 km' })
    expect(r.resultats).toEqual([{ de: 'chercher' }])
  })

  it('renvoie une erreur de l’outil final à Claude, qui se corrige', async () => {
    const { repondre } = await import('../../src/lib/claude.ts')
    create
      .mockResolvedValueOnce(tour([appel('a', 'finir', { n: 1 })]))
      .mockResolvedValueOnce(tour([appel('b', 'finir', { n: 2 })]))
    const r = await repondre(
      'cle',
      'consigne',
      'question',
      [],
      (_nom, entree) => ((entree as { n: number }).n === 1 ? { erreur: 'non' } : { recu: 1 }),
      'finir',
    )
    expect(r.finale).toEqual({ n: 2 })
    expect(create).toHaveBeenCalledTimes(2)
  })
})
