import { afterEach, describe, expect, it, vi } from 'vitest'
import { DELAI_MINIMAL_MS, ecouterLesNouvellesVersions, leSiteRepond, surveillerLesMisesAJour } from '../../src/lib/miseAJour.ts'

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

  it('redemande au retour du réseau quand la demande d’avant avait échoué hors ligne', async () => {
    vi.useFakeTimers()
    const m = monde()
    m.update.mockRejectedValueOnce(new Error('hors ligne'))
    surveillerLesMisesAJour(m.conteneur, m.fenetre, m.document)
    await vi.advanceTimersByTimeAsync(DELAI_MINIMAL_MS)
    // On reprend l'application en forêt : rien ne répond.
    m.document.dispatchEvent(new Event('visibilitychange'))
    await vi.advanceTimersByTimeAsync(60_000)
    m.fenetre.dispatchEvent(new Event('online'))
    await vi.advanceTimersByTimeAsync(0)
    expect(m.update).toHaveBeenCalledTimes(2)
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

  it('signale aussi un fichier de la version d’avant devenu introuvable', async () => {
    const m = monde()
    const signaler = vi.fn()
    ecouterLesNouvellesVersions(undefined, m.fenetre, signaler, () => Promise.resolve(true))
    m.fenetre.dispatchEvent(new Event('vite:preloadError'))
    await vi.waitFor(() => {
      expect(signaler).toHaveBeenCalledTimes(1)
    })
  })

  it('n’annonce pas une version neuve quand c’est le réseau qui manque', async () => {
    const m = monde()
    const signaler = vi.fn()
    const siteRepond = vi.fn(() => Promise.resolve(false))
    ecouterLesNouvellesVersions(undefined, m.fenetre, signaler, siteRepond)
    m.fenetre.dispatchEvent(new Event('vite:preloadError'))
    await new Promise((r) => setTimeout(r, 0))
    expect(siteRepond).toHaveBeenCalledTimes(1)
    expect(signaler).not.toHaveBeenCalled()
  })
})

describe('leSiteRepond', () => {
  it('demande au réseau, sans passer par la copie du service worker', async () => {
    const chercher = vi.fn(() => Promise.resolve(new Response(null)))
    expect(await leSiteRepond(chercher)).toBe(true)
    // `public/sw.js` ne répond qu'aux GET : un HEAD va au réseau.
    expect(chercher).toHaveBeenCalledWith('./version.json', { method: 'HEAD', cache: 'no-store' })
  })

  it('un réseau muet n’est pas une réponse', async () => {
    expect(await leSiteRepond(() => Promise.reject(new TypeError('Failed to fetch')))).toBe(false)
  })
})
