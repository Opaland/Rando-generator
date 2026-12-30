import { afterEach, describe, expect, it, vi } from 'vitest'
import { DELAI_MINIMAL_MS, ecouterLesNouvellesVersions, surveillerLesMisesAJour } from '../../src/lib/miseAJour.ts'

/**
 * Une application installée n'est pas rechargée : on la reprend. Le
 * navigateur ne revérifie alors pas le service worker, et une version
 * publiée reste inconnue. La page demande donc elle-même.
 */
function monde() {
  const fenetre = new EventTarget()
  const document = Object.assign(new EventTarget(), { visibilityState: 'visible' })
  const update = vi.fn(() => Promise.resolve())
  const conteneur = Object.assign(new EventTarget(), {
    controller: null as object | null,
    getRegistration: () => Promise.resolve({ update }),
  })
  return { fenetre, document, conteneur, update }
}

afterEach(() => {
  vi.useRealTimers()
})

describe('surveillerLesMisesAJour', () => {
  it('redemande la version quand on revient sur l’application, pas quand on la quitte', async () => {
    vi.useFakeTimers()
    const m = monde()
    surveillerLesMisesAJour(m.conteneur, m.fenetre, m.document)
    vi.advanceTimersByTime(DELAI_MINIMAL_MS)
    m.document.visibilityState = 'hidden'
    m.document.dispatchEvent(new Event('visibilitychange'))
    await vi.advanceTimersByTimeAsync(0)
    expect(m.update).not.toHaveBeenCalled()

    m.document.visibilityState = 'visible'
    m.document.dispatchEvent(new Event('visibilitychange'))
    await vi.advanceTimersByTimeAsync(0)
    expect(m.update).toHaveBeenCalledTimes(1)
  })

  it('redemande au retour du réseau, sans insister deux fois de suite', async () => {
    vi.useFakeTimers()
    const m = monde()
    surveillerLesMisesAJour(m.conteneur, m.fenetre, m.document)
    vi.advanceTimersByTime(DELAI_MINIMAL_MS)
    m.fenetre.dispatchEvent(new Event('online'))
    m.fenetre.dispatchEvent(new Event('online'))
    await vi.advanceTimersByTimeAsync(0)
    expect(m.update).toHaveBeenCalledTimes(1)
  })

  it('redemande toutes les heures tant que l’application est à l’écran', async () => {
    vi.useFakeTimers()
    const m = monde()
    surveillerLesMisesAJour(m.conteneur, m.fenetre, m.document)
    await vi.advanceTimersByTimeAsync(60 * 60_000)
    expect(m.update).toHaveBeenCalledTimes(1)
  })

  it('un échec de vérification ne casse rien, et s’arrête sur demande', async () => {
    vi.useFakeTimers()
    const m = monde()
    m.update.mockRejectedValue(new Error('hors ligne'))
    const arreter = surveillerLesMisesAJour(m.conteneur, m.fenetre, m.document)
    await vi.advanceTimersByTimeAsync(60 * 60_000)
    arreter()
    await vi.advanceTimersByTimeAsync(3 * 60 * 60_000)
    expect(m.update).toHaveBeenCalledTimes(1)
  })
})

describe('ecouterLesNouvellesVersions', () => {
  it('ne signale pas la première prise de contrôle', () => {
    const m = monde()
    const signaler = vi.fn()
    ecouterLesNouvellesVersions(m.conteneur, m.fenetre, signaler)
    m.conteneur.dispatchEvent(new Event('controllerchange'))
    expect(signaler).not.toHaveBeenCalled()
  })

  it('signale la version suivante, même à la toute première visite', () => {
    const m = monde()
    const signaler = vi.fn()
    ecouterLesNouvellesVersions(m.conteneur, m.fenetre, signaler)
    m.conteneur.dispatchEvent(new Event('controllerchange'))
    m.conteneur.dispatchEvent(new Event('controllerchange'))
    expect(signaler).toHaveBeenCalledTimes(1)
  })

  it('signale tout changement quand une version tenait déjà la page', () => {
    const m = monde()
    m.conteneur.controller = {}
    const signaler = vi.fn()
    ecouterLesNouvellesVersions(m.conteneur, m.fenetre, signaler)
    m.conteneur.dispatchEvent(new Event('controllerchange'))
    expect(signaler).toHaveBeenCalledTimes(1)
  })

  it('signale aussi un fichier de la version d’avant devenu introuvable', () => {
    const m = monde()
    const signaler = vi.fn()
    ecouterLesNouvellesVersions(undefined, m.fenetre, signaler)
    m.fenetre.dispatchEvent(new Event('vite:preloadError'))
    expect(signaler).toHaveBeenCalledTimes(1)
  })
})
