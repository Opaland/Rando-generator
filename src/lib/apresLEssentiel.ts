/**
 * Attendre que la carte soit là et qu'aucune zone ne soit en route.
 *
 * L'installation hors ligne télécharge un mégaoctet que personne n'attend. Au
 * chargement de la page, elle le prenait sur le débit de la carte et de la
 * première zone : à 400 kbit/s, la carte arrivait à 30 s au lieu de 12
 * (`docs/MESURE_RESEAU_LENT_30_12.md`).
 *
 * Sans plafond de durée : un chargement de zone finit toujours, par son
 * propre délai. Fermer l'onglet avant laisse l'application sans hors-ligne
 * jusqu'à la visite suivante ; la zone, elle, est déjà sur l'appareil.
 */
interface Magasin {
  getState: () => { zoneLoading: boolean }
  subscribe: (ecouteur: (etat: { zoneLoading: boolean }) => void) => () => void
}

export async function apresLEssentiel(
  chargerLaCarte: () => Promise<unknown>,
  magasin: Magasin,
): Promise<void> {
  // Une carte qui ne vient pas n'est pas une raison de se passer du hors-ligne.
  await chargerLaCarte().catch(() => undefined)
  if (!magasin.getState().zoneLoading) return
  await new Promise<void>((libre) => {
    const cesser = magasin.subscribe((etat) => {
      if (etat.zoneLoading) return
      cesser()
      libre()
    })
  })
}
