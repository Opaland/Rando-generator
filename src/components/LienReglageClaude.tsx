import { useCleClaude } from '../store/cleClaude.ts'

/**
 * « Réglages, section Claude », qui y mène (#762).
 *
 * Trois écrans renvoyaient « dans Réglages » en toutes lettres : la clé y
 * vivait repliée sous un autre titre, et le mode simple cachait la section.
 */
export function LienReglageClaude() {
  const viser = useCleClaude((s) => s.viserLeReglage)
  return (
    <button type="button" className="btn-link" onClick={viser} data-testid="aller-reglage-claude">
      Ouvrir Réglages, section Claude
    </button>
  )
}
