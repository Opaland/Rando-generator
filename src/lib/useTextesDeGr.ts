import { useEffect, useState } from 'react'

/**
 * Les textes de la nuit sur les GR (#796), lus à la première fiche qui a des
 * étapes. Un fichier absent (404 : aucun texte écrit) est retenu pour la
 * session ; une panne de réseau se retente à la fiche suivante.
 */
let chargement: Promise<unknown> | null = null

function charger(): Promise<unknown> {
  chargement ??= fetch(`${import.meta.env.BASE_URL}data/textes-claude/gr-etapes.json`)
    .then((r) => (r.ok ? (r.json() as Promise<unknown>) : {}))
    .catch(() => {
      chargement = null
      return null
    })
  return chargement
}

export function useTextesDeGr(actif: boolean): unknown {
  const [textes, setTextes] = useState<unknown>(null)
  useEffect(() => {
    if (!actif) return
    let abandonne = false
    void charger().then((d) => {
      if (!abandonne) setTextes(d)
    })
    return () => {
      abandonne = true
    }
  }, [actif])
  return textes
}
