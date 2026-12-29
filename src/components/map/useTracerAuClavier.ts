import { useEffect, useState, type RefObject } from 'react'
import type { Map as MaplibreMap } from 'maplibre-gl'
import {
  centreDuViseur,
  touchePoseUneEtape,
  type PointDeCarte,
} from '../../lib/centreDuViseur.ts'
import { useAppStore } from '../../store/appStore.ts'

const surface = (id: string) => document.querySelector(`[data-testid="${id}"]`)

/** Ce qui peut couvrir le milieu de la carte pendant qu'on trace. */
const SURFACES = { panneau: 'route-drawer', feuille: 'sidebar', legende: 'map-legend' } as const

function mesurer(map: MaplibreMap): PointDeCarte {
  return centreDuViseur(map.getContainer().getBoundingClientRect(), {
    panneau: surface(SURFACES.panneau)?.getBoundingClientRect(),
    feuille: surface(SURFACES.feuille)?.getBoundingClientRect(),
    legende: surface(SURFACES.legende)?.getBoundingClientRect(),
  })
}

/**
 * Tracer au clavier (#758, WCAG 2.1.1) : MapLibre déplace déjà la carte aux
 * flèches, Entrée ou Espace pose l'étape sous le viseur. Rend la place du
 * viseur, ou `null` quand il n'a pas à se montrer.
 *
 * L'écoute est sur le canevas, pas sur la fenêtre : une touche tapée dans un
 * champ ou sur un bouton n'y passe pas.
 */
export function useTracerAuClavier(
  mapRef: RefObject<MaplibreMap | null>,
  ready: boolean,
): PointDeCarte | null {
  const drawMode = useAppStore((s) => s.drawMode)
  const [viseur, setViseur] = useState<PointDeCarte | null>(null)

  useEffect(() => {
    const map = mapRef.current
    if (!map || !ready || !drawMode) return
    const canevas = map.getCanvas()
    // Le point affiché, et lui seul, sert à poser : le recalculer à l'appui
    // pourrait en donner un autre que celui qu'on voit.
    let affiche: PointDeCarte | null = null
    const montrer = (point: PointDeCarte | null) => {
      affiche = point
      setViseur(point)
    }
    const cacher = () => {
      montrer(null)
    }
    const suivre = () => {
      if (affiche) montrer(mesurer(map))
    }
    const surFocus = () => {
      if (canevas.matches(':focus-visible')) montrer(mesurer(map))
    }
    const surTouche = (e: KeyboardEvent) => {
      const pose = touchePoseUneEtape(e)
      // Espace ferait aussi défiler la page.
      if (pose) e.preventDefault()
      if (!affiche) {
        // Focus venu de la souris : la première touche montre où l'on vise,
        // elle ne pose rien à un endroit que personne n'a vu.
        montrer(mesurer(map))
        return
      }
      if (!pose) return
      const { lng, lat } = map.unproject([affiche.x, affiche.y])
      useAppStore.getState().addDrawPoint([lng, lat])
    }

    canevas.addEventListener('focus', surFocus)
    canevas.addEventListener('blur', cacher)
    canevas.addEventListener('pointerdown', cacher)
    canevas.addEventListener('keydown', surTouche)
    // Le panneau grandit avec un message d'erreur, la feuille se replie.
    const taille = new ResizeObserver(suivre)
    taille.observe(map.getContainer())
    for (const id of Object.values(SURFACES)) {
      const element = surface(id)
      if (element) taille.observe(element)
    }
    // Le canevas pouvait déjà avoir le focus quand le tracé s'est ouvert.
    if (document.activeElement === canevas) surFocus()

    return () => {
      canevas.removeEventListener('focus', surFocus)
      canevas.removeEventListener('blur', cacher)
      canevas.removeEventListener('pointerdown', cacher)
      canevas.removeEventListener('keydown', surTouche)
      taille.disconnect()
      setViseur(null)
    }
  }, [mapRef, ready, drawMode])

  return viseur
}
