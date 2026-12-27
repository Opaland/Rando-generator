import { create } from 'zustand'
import { useAppStore } from './appStore.ts'
import { gardienDeLEcran, type EcranTenu } from './ecranAllume.ts'

/**
 * Le navigateur a-t-il accordé de tenir l'écran allumé ? (#913)
 *
 * Un état à part : il ne vaut que pour la durée d'une marche, et ni les
 * zones ni les traces ne le lisent.
 */
export const useEcranTenu = create<{ tenu: EcranTenu }>(() => ({ tenu: null }))

const regler = gardienDeLEcran({
  demander:
    typeof navigator !== 'undefined' && 'wakeLock' in navigator
      ? () => navigator.wakeLock.request('screen')
      : null,
  pageVisible: () => document.visibilityState === 'visible',
  surVisibilite: (suite) => {
    if (typeof document !== 'undefined') document.addEventListener('visibilitychange', suite)
  },
  maintenant: () => Date.now(),
  dire: (tenu) => {
    useEcranTenu.setState({ tenu })
  },
})

useAppStore.subscribe((etat) => {
  regler(etat.enregistrement.etat === 'enregistrement')
})
