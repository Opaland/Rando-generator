import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.tsx'
import { apresLEssentiel } from './lib/apresLEssentiel.ts'
import { observerReseau } from './lib/observerReseau.ts'
import { conteneurServiceWorker } from './lib/serviceWorker.ts'
import { useAppStore } from './store/appStore.ts'
import './index.css'

// Posé avant le premier rendu : une requête partie pendant le démarrage
// compte autant que les autres, et un compteur qui commencerait après coup
// afficherait un chiffre plus flatteur que la réalité (issue #178).
observerReseau((url, corps) => {
  useAppStore.getState().noterSortieReseau(url, corps)
})

const rootElement = document.getElementById('root')
if (!rootElement) {
  throw new Error('Élément racine #root introuvable')
}

createRoot(rootElement).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

// Service worker : rend l'application ouvrable hors connexion et met en cache
// les fonds de carte déjà consultés. Uniquement en production — en
// développement il masquerait les modifications de code.
const conteneur = conteneurServiceWorker()
if (conteneur && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    // Le même morceau que le `lazy` d'App.tsx : il n'est téléchargé qu'une fois.
    apresLEssentiel(() => import('./components/MapView.tsx'), useAppStore)
      .then(() => conteneur.register(`${import.meta.env.BASE_URL}sw.js`))
      .catch(() => {
        // Contexte non sécurisé ou navigateur sans support : l'application
        // fonctionne exactement comme avant, simplement sans hors-ligne.
      })
  })
}
