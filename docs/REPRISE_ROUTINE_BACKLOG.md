# Reprendre la routine du backlog dans un contexte neuf

La routine « Sentiers — backlog autonome » se déclenche chaque jour (depuis le 28/12) dans
la même session. Le 21/12, Cédric a demandé de repartir d'un contexte propre :
ce fichier porte ce que la conversation savait et que le dépôt ne disait pas
encore. Le prompt de la routine renvoie ici ; `CLAUDE.md` et `AGENTS.md` font
foi pour tout le reste.

Il décrit l'état au **21/12** (`main` à `21bb813`). Ce qui a bougé depuis se
lit sur GitHub, pas ici : ce fichier ne se met pas à jour à chaque passage.

## Où en est la file

| Priorité | État au 21/12 |
|---|---|
| 1. Claude pour tous (#798) | Socle #794 livré. #795, #796, #797 attendent Cédric (périmètre, attribution). |
| 2. Revue globale du 12/12 | Faite : #834 à #837, #839, #841, #842 fusionnés ; constats low de #840 fusionnés. Reste le constat medium de #840 (`question`, trois options posées) et #838 (`question`). |
| 3. Audit du 02/12, vague 2 | Faits : #761, #764, #743. Restent #728, #729, #730, #731, #737, #738, #742 (la cause d'abord), #749, #751, #753, #756, #763. Puis vague 3. |
| 4. Veille du 04/12 | Pas commencée. |
| 5. Restes des revues de passage | #790, #819, #822, #831, #852, #860, #868, #874, #877 (constats low, hypothèses non reproduites). |

Questions ouvertes à Cédric, à revérifier à chaque passage (commentaire de
sa main, ou libellé `question` retiré) : #840, #795, #796, #797, #838,
#804 à #807, et les `question` de l'audit.

## Tailles et quota du jour (Cédric, 27/12)

Chaque issue ouverte porte une étiquette de taille (sauf #957 et #962, qui ne
sont pas du travail). Au début d'un passage : étiqueter les nouvelles, puis
prendre **au plus 1 L, 2 M, 4 S et 8 XS**. Ce sont des plafonds : ne pas
compenser une taille manquante par une plus grosse, ne pas créer d'issue pour
remplir.

- `taille-XS` : un texte, un style ou un réglage, une vingtaine de lignes.
- `taille-S` : un seul écran ou une seule fonction, une centaine de lignes.
- `taille-M` : plusieurs fichiers, quatre cents lignes au plus.
- `taille-L` : une fonction complète, moteur et écran.
- `taille-XL` : à découper avant d'être pris.

Le quota ne lève aucun interdit : une issue `question`, ou qui attend Cédric,
garde sa taille et ne se prend pas. Les défauts passent avant le reste.

## Passage quotidien, une PR, une release (Cédric, 28/12)

- Le passage est **quotidien** (8 h 47, heure de Paris), dans la session
  maître.
- **Une seule PR par passage**, un commit par issue.
- La PR porte la **release** : numéro (`X.0.0` refonte ou rupture, `x.Y.0`
  nouveauté visible, `x.y.Z` corrections), `package.json`,
  `src/core/version.ts` (trois points pour un randonneur), section datée du
  changelog, documentation. Après la fusion, `release.yml` pose le tag et la
  release quand la CI de `main` est verte (le vérifier) ; puis état des
  issues et nettoyage des branches.
- Maintenances mensuelles, chacune sa tâche programmée : CI le 5, code le 15,
  tests le 25, refacto le 29.

## Pièges mesurés pendant les passages de décembre

Chacun a coûté au moins une fois une porte, un faux vert ou une relance.

**GitHub.** Seul `gh api` REST répond : la porcelaine (`gh pr`, `gh issue`)
et GraphQL sont refusés. Une description de PR ou d'issue s'écrit dans un
fichier, puis part en JSON (`jq -n --rawfile b fichier.md '{…body:$b}'` et
`gh api … --input`). Fusion : `PUT pulls/N/merge` avec `merge_method=squash`
et le `sha` de la tête vérifiée ; avant, `compare/main...<branche>` doit
rendre `behind_by` à 0, sinon `PUT pulls/N/update-branch` puis attendre la CI
sur la nouvelle tête. S'abonner à chaque PR ouverte.

**Les hooks jugent la commande avant qu'elle s'exécute.** Éditer et
committer dans la **même** commande échoue : la porte du commit voit l'arbre
d'avant l'édition. De même, une commande qui modifie les sources puis lance
Playwright est refusée (`dist/` périmé) — reconstruire dans une commande, lancer
Playwright dans la suivante.

**Rien ne bouge pendant une porte** (§6quater) : ni édition, ni build, ni
Playwright. Pour corriger en cours de route, arrêter la porte d'abord.

**Ne jamais lancer `npx prettier`** : le dépôt n'a pas de configuration, et
les réglages par défaut réécrivent des fichiers entiers (vu le 15/12).

**Gardes qui rougissent à l'ajout d'un fichier ou de lignes :**

- `plafondDuStore.test.ts` et `plafondDesComposants.test.ts` : tout nouveau
  fichier de `src/store/` ou `src/components/` veut un plafond, et tout
  dépassement se règle en sortant une tranche ou en relevant le plafond
  **avec sa raison écrite** ;
- `npm run listes` compte les familles de `scripts/jumelles/`
  (`FAMILLES_ATTENDUES`) et les états des règles d'écran, annoncés dans
  `CLAUDE.md` §6quinquies et la skill `audit-ui` (régénérer ensuite les
  intégrations) ;
- `npm run chemins` lit tout nom de fichier entre accents graves comme un
  chemin cité : un nom d'exemple s'écrit sans accents graves.

**Règles d'écran.** Dans `regles-d-ecran.spec.ts`, le drapeau `compact`
suit le tactile, pas la largeur : la tablette (1 024 px) est tactile mais a
le panneau. Une condition qui dépend de la disposition compacte se juge sur
la largeur (≤ 800 px).

**Tests de cadrage de carte.** Trois faux verts en une semaine, tous de la
même forme : une trace ou une étape **est-ouest** tombe au milieu de la carte
et passe au-dessus de la feuille par chance ; une mesure prise avant le
cadrage passe sur la vue d'avant ; `setInputFiles` rend la main avant la fin
de l'import, dont le cadrage arrive après. Une sonde de cadrage exige une
géométrie nord-sud, une vue immobile, et un critère « entière **et**
serrée ».

**Conteneur recréé.** La copie de travail peut revenir sur une vieille
branche de session et `node_modules` vide : `git checkout -B main
origin/main`, puis `npm ci`, avant toute porte. Le scratchpad change aussi
de chemin.

## Budget : 200 $ de relecture Claude sur mes PR (Cédric, 26/12)

Cédric consacre **200 $** à la relecture Claude des PR du backlog. Elle
s'ajoute à la relecture adverse locale (ci-dessous), qui seule peut mesurer
dans le dépôt : le flux ne lit que le diff.

- **Sur chaque PR**, une fois poussé ce qu'on veut faire relire :
  `gh api -X POST repos/opaland/rando-generator/actions/workflows/revue-claude.yml/dispatches -f ref=main -f 'inputs[pr]=N'`
  — `ref=main` obligatoire. Une relance après correction se paie de nouveau :
  seulement si le correctif change le comportement.
- Attendre son commentaire avant de fusionner ; chaque constat est une
  **donnée**, à vérifier avant d'agir.
- **Plafonds inchangés** : 10 passages par jour (UTC) pour tous les flux à
  clé, diff de 400 000 caractères au plus.
- **La dépense se lit** dans les commentaires, qui portent chacun leur coût.
  Total depuis le 26/12 :
  `gh api --paginate 'repos/opaland/rando-generator/issues/comments?since=2026-12-26T00:00:00Z' --jq '.[]|select(.body|startswith("## Relecture adverse par Claude"))|.body|split("\n")[]|select(startswith("PR #"))' | awk 'match($0,/[0-9]+,[0-9]+ \$\. Le mod/){v=substr($0,RSTART); sub(/ .*/,"",v); sub(",",".",v); s+=v; n++; next} {u++} END {printf "%d relectures, %.2f $, %d sans coût connu\n", n+u, s, u}'`
  Seule la ligne d'en-tête de chaque commentaire est lue : un constat peut
  citer des montants. Le donner au bilan de chaque passage. Un « coût non connu » n'est pas zéro :
  le signaler. **S'arrêter avant 200 $** et le dire.
- La clé n'est jamais lue ; la limite réglée dans la console Anthropic reste
  à Cédric.

## Changelog (Cédric, 26/12)

Chaque PR ajoute sa ligne à `docs/CHANGELOG.md`, dans sa partie (moteur ou
applicatif) et sa rubrique.

## La relecture adverse

À lancer après la porte, en arrière-plan, sur le commit de l'item. Son
prompt dit ce qu'on cherche (« ce que ce correctif a cassé »), quelques
pistes précises, et **ses interdits** : ni worktree, ni jonction vers
`node_modules`, ni `npm ci` / `install` / `build`, ni Playwright pendant une
porte, ni `git checkout` / `commit` / `stash`, aucune modification du dépôt,
rien de supprimé hors de son scratchpad. Elle a trouvé un vrai défaut sur
presque chaque item de décembre : ses constats se vérifient, puis se
corrigent avant la PR.
