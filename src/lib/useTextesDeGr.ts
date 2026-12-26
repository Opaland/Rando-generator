import { useEffect, useState } from 'react'

/**
 * Les textes de la nuit sur les GR (#796), lus à la première fiche qui a des
 * étapes. Le fichier n'existe qu'une fois qu'un texte a été écrit : une
 * absence ou une panne ne dit rien, et se retente à la prochaine fiche.
 */
let chargement: Promise<unknown> | null = null

function charger(): Promise<unknown> {
  chargement ??= fetch(`${import.meta.env.BASE_URL}data/textes-claude/gr-etapes.json`)
    .then((r) => (r.ok ? (r.json() as Promise<unknown>) : null))
    .catch(() => null)
    .then((d) => {
      if (d === null) chargement = null
      return d
    })
  return chargement
}

export function useTextesDeGr(): unknown {
  const [textes, setTextes] = useState<unknown>(null)
  useEffect(() => {
    let abandonne = false
    void charger().then((d) => {
      if (!abandonne) setTextes(d)
    })
    return () => {
      abandonne = true
    }
  }, [])
  return textes
}
