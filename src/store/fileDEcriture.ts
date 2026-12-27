/**
 * Toutes les écritures de la sortie en cours, dans l'ordre.
 *
 * Elles ne peuvent pas se chevaucher, et ce n'est pas une précaution
 * théorique : la première version effaçait l'ancien tampon **en parallèle**
 * des premières positions, et l'effacement gagnait la course. Une sortie
 * démarrée puis rechargée revenait vide — mesuré, quatre points écrits, zéro
 * relu. Le défaut ne se voyait qu'au rechargement, c'est-à-dire au seul
 * moment qui compte.
 *
 * Elle sait aussi se retenir : au démarrage de l'application, démarrer une
 * sortie efface un tampon que personne n'a encore relu (#1000).
 */
export interface FileDEcriture {
  enfiler: (tache: () => Promise<void>) => Promise<void>
  /** Rien ne s'écrit plus avant `relacher`. */
  retenir: () => void
  relacher: () => void
  retenue: () => boolean
  /** Attend que tout ce qui est enfilé soit allé au disque. */
  terminees: () => Promise<void>
}

export function creerFileDEcriture(): FileDEcriture {
  let chaine: Promise<void> = Promise.resolve()
  let ouvrir: (() => void) | null = null
  return {
    enfiler(tache) {
      chaine = chaine.then(tache, tache).catch(() => {
        // Une écriture ratée — quota, base fermée — ne bloque pas les suivantes.
      })
      return chaine
    },
    retenir() {
      // Appelée deux fois (StrictMode, en développement) : un second verrou
      // aurait remplacé le premier, que plus rien n'aurait ouvert.
      if (ouvrir) return
      const ouverte = new Promise<void>((resoudre) => {
        ouvrir = resoudre
      })
      chaine = chaine.then(() => ouverte)
    },
    relacher() {
      ouvrir?.()
      ouvrir = null
    },
    retenue: () => ouvrir !== null,
    terminees: () => chaine,
  }
}
