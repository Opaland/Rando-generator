---
name: audit-pwa
description: "Vérifier que Sentiers s'installe, démarre hors ligne et se met à jour — manifest, service worker, précache, bannière de nouvelle version, installation sur iPhone. À lancer après une modification de `public/sw.js`, du manifest, de `vite.config.ts` ou de la bannière, avant une release, et quand quelqu'un dit « je n'ai pas la nouvelle version »."
---
<!-- Fichier généré par scripts/generer-integrations.mjs depuis .claude/skills/audit-pwa/SKILL.md : ne pas modifier, relancer le script. -->

# Audit de la PWA

## Ce qui se vérifie ici

```bash
npm run build
```

```bash
PW_CHROMIUM_PATH=/opt/pw-browsers/chromium npx playwright test tests/e2e/pwa.spec.ts tests/e2e/mise-a-jour.spec.ts tests/e2e/installation-ios.spec.ts tests/e2e/offline.spec.ts --trace off
```

(La variable ne vaut que dans le conteneur cloud.)

- `dist/sw.js` précache les fichiers du build, `version.json` compris, et
  pas le morceau du SDK Anthropic ;
- `dist/version.json` porte la version de `package.json` et les trois points
  de `src/core/version.ts` : ce sont eux que la bannière montre ;
- le manifest garde `scope` et `start_url` relatifs (le site vit dans un
  sous-dossier sur GitHub Pages), et **pas d'`id`** : le navigateur le résout
  contre l'origine, et « ./ » changeait l'identité des applications déjà
  installées (30/12).

## Ce qui ne se vérifie pas ici

`context.setOffline` de Playwright ne coupe pas les requêtes du service
worker (CLAUDE.md §1) : un test « hors ligne » qui ne peut pas rougir ne
prouve rien. Et aucun navigateur du conteneur n'est un téléphone. Avant de
dire que ça marche sur un appareil, le faire sur l'appareil, ou l'écrire
comme non vérifié (CLAUDE.md §5, §10) :

1. Android (Chrome) : « Installer » propose l'application, qui s'ouvre sans
   barre d'adresse.
2. iPhone (Safari) : la consigne « Partager » puis « Sur l’écran d’accueil »
   s'affiche, l'icône est la bonne, la consigne disparaît dans l'application
   installée.
3. Mode avion après une première visite : l'application démarre.
4. Après un déploiement, rouvrir l'application installée sans la tuer : la
   bannière annonce la nouvelle version et « Recharger » l'applique.

## Les pièges connus

- Une application installée reste ouverte des jours et ne navigue jamais :
  la vérification de version est déclenchée par `src/lib/miseAJour.ts`
  (reprise, retour du réseau, chaque heure).
- La première prise de contrôle du service worker n'est pas une mise à jour.
- Après une publication, les morceaux de l'ancienne version ont disparu du
  serveur : d'où l'écoute de `vite:preloadError`. Hors ligne il part aussi
  (SDK de Claude) : `leSiteRepond` tranche avant d'annoncer.
