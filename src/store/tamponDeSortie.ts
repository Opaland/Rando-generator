import type { Enregistrement } from '../core/recorder.ts'
import { entete, pointsAEcrire } from '../core/reprise.ts'
import type { SentiersDb } from '../db/database.ts'

export interface PortsTampon {
  base: () => SentiersDb | null
  enfiler: (tache: () => Promise<void>) => Promise<void>
  maintenant: () => number
  /** Le disque vient de refuser la sortie, ou de l'avoir rattrapée (#1003). */
  dire: (refuse: boolean) => void
}

export interface TamponDeSortie {
  ecrireEntete: (e: Enregistrement) => Promise<void>
  /** Écrit les points que le disque n'a pas encore vus. */
  ecrirePoints: (e: Enregistrement) => Promise<void>
  vider: (seulementSi?: () => boolean) => Promise<void>
  /**
   * Un dernier essai, et la réponse : la sortie entière est-elle sur le
   * disque ? C'est ce qui autorise à promettre qu'elle sera reproposée.
   */
  garder: (e: Enregistrement, seulementSi: () => boolean) => Promise<boolean>
  /** Le disque tient-il cette sortie-là, et non une autre ? */
  tient: (sortie: number) => boolean
  /** Ce que le disque contient, quand c'est un autre qui vient de le savoir. */
  contient: (points: number, sortie: number | null) => void
}

/** La sortie en cours, sur le disque : son en-tête et ses points. */
export function creerTampon(ports: PortsTampon): TamponDeSortie {
  /**
   * Combien de points de la sortie en cours sont déjà sur le disque.
   *
   * `null` veut dire « on ne sait plus » : la valeur sera relue en base au
   * prochain tour. C'est l'état après une écriture ratée, et c'est le seul
   * moment où la question se repose.
   *
   * Ce compteur remplace une lecture de `count()` avant **chaque** point.
   * Mesuré sur une sortie de deux mille points : les cent dernières
   * écritures coûtaient 95 ms contre 23 ms pour les cent premières — un
   * facteur quatre qui grandissait avec la sortie, c'est-à-dire qui
   * s'aggravait à mesure que la batterie baissait. Ce n'était pas l'ajout
   * qui coûtait, c'était le comptage.
   *
   * Il reste exact parce que la file sérialise tout : il n'avance qu'après
   * une écriture réussie, et se remet à `null` sinon.
   */
  let pointsEcrits: number | null = null
  /** L'en-tête que le disque a refusé : sans lui, les points ne se relisent pas. */
  let enteteDue: Enregistrement | null = null
  /** Le disque a refusé d'effacer : ses points sont ceux d'une autre sortie. */
  let effacementDu = false
  /**
   * L'instant de départ de la sortie que le disque contient. Une autre a pu
   * démarrer puis finir pendant qu'on rangeait la première : sans ce repère,
   * `garder` ajoutait les points de l'une à ceux de l'autre.
   */
  let sortieGardee: number | null = null

  async function solder(base: SentiersDb): Promise<void> {
    if (effacementDu) {
      await base.effacerEnregistrement()
      effacementDu = false
      pointsEcrits = 0
      sortieGardee = null
    }
    if (enteteDue) {
      await base.ecrireEntete(entete(enteteDue, ports.maintenant()))
      sortieGardee = enteteDue.demarreA
      enteteDue = null
    }
  }

  const contenue = () => enteteDue?.demarreA ?? (effacementDu ? null : sortieGardee)

  async function rattraper(base: SentiersDb, e: Enregistrement): Promise<void> {
    await solder(base)
    pointsEcrits ??= await base.compterPointsEnregistres()
    const aEcrire = pointsAEcrire(e, pointsEcrits)
    await base.ajouterPointsEnregistres(aEcrire)
    pointsEcrits += aEcrire.length
  }

  return {
    ecrireEntete: (e) =>
      ports.enfiler(async () => {
        const base = ports.base()
        if (!base) return
        enteteDue = e
        try {
          await solder(base)
        } catch {
          ports.dire(true)
        }
      }),

    ecrirePoints: (e) =>
      ports.enfiler(async () => {
        const base = ports.base()
        if (!base) return
        try {
          await rattraper(base, e)
          ports.dire(false)
        } catch {
          // Quota ou base fermée : la sortie continue en mémoire, et on ne
          // sait plus où en est le disque. Le prochain point relira le compte
          // et réécrira ce qui manque.
          pointsEcrits = null
          ports.dire(true)
        }
      }),

    vider: (seulementSi = () => true) =>
      ports.enfiler(async () => {
        const base = ports.base()
        if (!base || !seulementSi()) return
        effacementDu = true
        enteteDue = null
        try {
          await solder(base)
        } catch {
          ports.dire(true)
        }
      }),

    async garder(e, seulementSi) {
      let entiere = false
      await ports.enfiler(async () => {
        const base = ports.base()
        if (!base || !seulementSi()) return
        if (contenue() !== e.demarreA) return
        try {
          await rattraper(base, e)
          entiere = true
        } catch {
          pointsEcrits = null
        }
      })
      return entiere
    },

    tient: (sortie) => contenue() === sortie,

    contient(points, sortie) {
      pointsEcrits = points
      sortieGardee = sortie
    },
  }
}
