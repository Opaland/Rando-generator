import { expect, it, vi } from 'vitest'

/**
 * Le SDK d'Anthropic est laissé hors du précache (#673) : hors ligne, c'est
 * son chargement qui échoue, avant toute demande. La personne doit le lire.
 */
vi.mock('@anthropic-ai/sdk', () => {
  throw new TypeError('Failed to fetch dynamically imported module')
})

it('hors ligne, le chargement du SDK qui échoue dit de vérifier le réseau', async () => {
  const { rediger, repondre, ErreurClaude } = await import('../../src/lib/claude.ts')
  for (const demande of [
    () => rediger('cle', 'consigne', 'message'),
    () => repondre('cle', 'consigne', 'question', [], () => ({})),
  ]) {
    const erreur: unknown = await demande().catch((e: unknown) => e)
    expect(erreur).toBeInstanceOf(ErreurClaude)
    expect((erreur as Error).message).toMatch(/êtes-vous en ligne/)
  }
})
