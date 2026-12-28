---
name: outil-claude
description: "Ajouter ou modifier un usage agentique de Claude dans l'application Sentiers — un outil exécuté sur l'appareil, une consigne, un écran qui montre ce qui part. À utiliser avant de toucher `src/lib/claude.ts`, `src/core/outilsDeQuestions.ts`, `src/core/guideDeSortie.ts` ou `src/core/redactionClaude.ts`."
---
<!-- Fichier généré par scripts/generer-integrations.mjs depuis .claude/skills/outil-claude/SKILL.md : ne pas modifier, relancer le script. -->

# Donner un outil à Claude

Deux modèles dans le dépôt : les questions sur les sorties
(`src/core/outilsDeQuestions.ts`, réponse en texte) et le guide de sortie
(`src/core/guideDeSortie.ts`, réponse par un outil final).

## Les règles, qui priment sur la fonctionnalité

- **Rien de privé ne part** : ni trace, ni coordonnée, ni position, ni nom de
  fichier, ni date précise, ni itinéraire `PERSO`. L'outil rend des totaux et
  des noms publics, et un test l'asserte sur le résultat sérialisé.
- **Le code calcule, Claude écrit** : tout nombre du texte affiché doit être
  dans la demande ou dans un résultat d'outil (`verdictDuTexte`).
- **Claude ne modifie rien** : il propose, la personne ouvre ou enregistre.
- **Ce qui part se voit** à l'écran, et les textes qui le promettent le
  disent : `README.md`, `public/pourquoi.html`, `CeQuiSort.tsx`,
  `ReglageClaude.tsx` (CLAUDE.md §3 : chercher la formule, pas le fichier).
- **La clé est celle de la personne** et chaque tour compte dans le plafond
  (`src/lib/demandesClaude.ts`) : une boucle a un nombre de tours borné.

## Les étapes

1. L'exécuteur d'abord, pur, dans `src/core`, test rouge puis vert : entrée
   invalide → `{ erreur }`, jamais une exception ni un résultat inventé.
2. Schéma strict (`additionalProperties: false`), sans mot-clé que l'API
   refuse en mode strict.
3. La consigne dans `src/core/redactionClaude.ts`, à partir de `REGLES`.
4. La boucle est `repondre` dans `src/lib/claude.ts` ; les paramètres de
   l'appel viennent de `parametresClaude()`, jamais recopiés.
5. Un usage de plus dans `scripts/claude-reel.mjs`, avec les vrais outils :
   une API simulée ne voit pas un schéma refusé. Le flux ne tourne que sur
   `main`, avec la clé du dépôt — tant qu'il n'a pas tourné, l'écrire.
6. Un parcours e2e sur API simulée (`tests/e2e/claude-bilan.spec.ts`) qui
   relit les requêtes envoyées.
