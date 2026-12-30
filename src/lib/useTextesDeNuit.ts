import { useEffect, useState } from 'react'

/**
 * Les textes de la nuit d'une fonction (#795 à #797), lus au premier objet qui
 * peut en montrer un. Un fichier absent (404 : aucun texte écrit) est retenu
 * pour la session ; une panne de réseau se retente à l'objet suivant.
 */
export type FonctionAffichee = 'gr-etapes' | 'zones' | 'itineraires'

const chargements = new Map<FonctionAffichee, Promise<unknown>>()

function charger(nom: FonctionAffichee): Promise<unknown> {
  const deja = chargements.get(nom)
  if (deja) return deja
  const chargement = fetch(`${import.meta.env.BASE_URL}data/textes-claude/${nom}.json`)
    .then((r) => (r.ok ? (r.json() as Promise<unknown>) : {}))
    .catch(() => {
      chargements.delete(nom)
      return null
    })
  chargements.set(nom, chargement)
  return chargement
}

export function useTextesDeNuit(nom: FonctionAffichee, actif: boolean): unknown {
  const [textes, setTextes] = useState<unknown>(null)
  useEffect(() => {
    if (!actif) return
    let abandonne = false
    void charger(nom).then((d) => {
      if (!abandonne) setTextes(d)
    })
    return () => {
      abandonne = true
    }
  }, [nom, actif])
  return textes
}
