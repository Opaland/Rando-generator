/** Ce que `version.json`, écrit à la construction, annonce de la version servie. */
export interface VersionPubliee {
  version: string
  nouveautes: string[]
}

export function versionPubliee(brut: unknown): VersionPubliee | null {
  if (brut === null || typeof brut !== 'object') return null
  const { version, nouveautes } = brut as Record<string, unknown>
  if (typeof version !== 'string' || !Array.isArray(nouveautes)) return null
  if (nouveautes.length === 0 || !nouveautes.every((n): n is string => typeof n === 'string')) return null
  return { version, nouveautes }
}
