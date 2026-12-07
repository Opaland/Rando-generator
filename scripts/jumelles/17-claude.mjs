import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { echouer } from "./_socle.mjs";

/*
  ===========================================================================
  Le harnais Claude (#723) : tout appel à Claude respecte les règles, ou la
  porte échoue.
  ===========================================================================

  Le dépôt appelle Claude par trois chemins : l'application, avec la clé de
  chacun (#673) ; la CI, avec la clé du dépôt (#714) ; les sous-agents des
  sessions. Les règles qui les encadrent vivaient dans des commentaires, dans
  AGENTS.md et dans des prompts écrits à la main — aucune n'était tenue par
  une machine (§6quater : s'il faut le lire, il ne garde rien).

  Chaque règle ci-dessous échoue en nommant le fichier, et chacune a été vue
  échouer sur une injection (§1, tableau dans la PR de #723).
*/

/** Les fichiers suivis par git : ce qui part dans le dépôt, rien d'autre. */
const suivis = execFileSync("git", ["ls-files"], { encoding: "utf8" })
  .split("\n")
  .filter(Boolean);
const lire = (f) => readFileSync(f, "utf8");
const code = suivis.filter((f) => /^(src|scripts)\/.*\.(ts|tsx|mjs|js)$/.test(f));

/*
  1. Points d'appel fermés. Un nouvel appel à l'API est une décision : il
  s'ajoute ici, avec sa raison, ou il ne passe pas. Un appel, c'est le SDK
  importé ou l'adresse de l'API écrite avec son schéma : nommer Claude dans
  un texte (« Ce qui sort ») ou déclarer son hôte n'en est pas un.
*/
const POINTS_D_APPEL = {
  "src/lib/claude.ts": "l'application, avec la clé de l'utilisateur (#673)",
  "scripts/revue/relire.mjs": "la relecture en CI, avec la clé du dépôt (#714)",
  "scripts/claude-reel.mjs": "le contrôle réel des appels de l'application, avec la clé du dépôt (#719)",
  "scripts/claude-nuit.mjs": "les textes de la nuit, sur des faits publics, avec la clé du dépôt (#794)",
};
const APPEL = /['"]@anthropic-ai\/sdk['"]|https?:\/\/api\.anthropic\.com/;
for (const f of code) {
  if (f === "scripts/jumelles/17-claude.mjs") continue;
  const texte = lire(f);
  if (APPEL.test(texte) && !(f in POINTS_D_APPEL)) {
    echouer(
      `${f} appelle Claude (SDK ou api.anthropic.com) hors des points d'appel` +
        ` nommés dans scripts/jumelles/17-claude.mjs.\n  → un nouvel appel est` +
        ` une décision : l'ajouter à POINTS_D_APPEL avec sa raison (#723).`,
    );
  }
}

/*
  2. Un seul identifiant de modèle : `MODELE_CLAUDE`. Un second, écrit en
  dur, changerait de modèle sans que les tarifs ni la vérification suivent.
  `redactionClaude.ts` porte aussi la table des tarifs, qui nomme des modèles.
*/
const MODELE = /['"`]claude-(opus|sonnet|haiku|fable|mythos)-[0-9][\w-]*['"`]/;
for (const f of code) {
  if (f === "src/core/redactionClaude.ts") continue;
  const trouve = MODELE.exec(lire(f));
  if (trouve) {
    echouer(
      `${f} écrit l'identifiant de modèle ${trouve[0]} en dur.\n  → importer` +
        ` MODELE_CLAUDE de src/core/redactionClaude.ts, source unique (#723).`,
    );
  }
}

/*
  3. La clé du dépôt confinée : dans l'`env` d'une étape seulement, dans un
  job gardé sur `main`, dans un flux qui ne se déclenche jamais sur une PR.
  La lecture est textuelle, par blocs d'indentation : pas de bibliothèque
  YAML dans le dépôt, et les flux sont écrits à la main.
*/
const SECRET = "secrets.ANTHROPIC_API_KEY";
for (const f of suivis.filter((x) => /^\.github\/workflows\/.*\.ya?ml$/.test(x))) {
  const lignes = lire(f).split("\n");
  const usages = lignes.flatMap((l, i) => (l.includes(SECRET) ? [i] : []));
  if (usages.length === 0) continue;
  // Tout ce qui précède `jobs:`, commentaires retirés : `on: pull_request`,
  // `on: [pull_request]` et la forme en bloc disent la même chose
  // (relecture adverse de #723).
  const declencheurs = lire(f)
    .split(/\njobs:/)[0]
    .split("\n")
    .map((l) => l.replace(/#.*$/, ""))
    .join("\n");
  if (/\bpull_request(_target)?\b/.test(declencheurs)) {
    echouer(
      `${f} donne ${SECRET} à un flux déclenché par une PR.\n  → une PR` +
        ` choisit son code : ce flux ne doit partir que par workflow_dispatch` +
        ` ou schedule (#723).`,
    );
  }
  for (const i of usages) {
    const indentation = (l) => l.length - l.trimStart().length;
    // Le bloc `env:` qui contient la ligne doit appartenir à une étape :
    // remonter jusqu'à `env:`, puis jusqu'à la ligne qui l'ouvre.
    let j = i;
    while (j >= 0 && !/^\s*env:\s*$/.test(lignes[j])) j--;
    let k = j - 1;
    while (k >= 0 && (lignes[k].trim() === "" || indentation(lignes[k]) >= indentation(lignes[j]))) k--;
    const parent = k >= 0 ? lignes[k] : "";
    const estUneEtape = /^\s*-\s/.test(parent) || (k >= 0 && /^\s*-\s/.test(lignes.slice(0, j).reverse().find((l) => indentation(l) < indentation(lignes[j])) ?? ""));
    if (j < 0 || !estUneEtape) {
      echouer(
        `${f}:${String(i + 1)} : ${SECRET} n'est pas dans l'env d'une étape.\n` +
          `  → posé sur un job ou le flux, il serait donné à chaque étape (#723).`,
      );
    }
    // Le job qui contient l'étape : la dernière ligne `  nom:` à deux espaces.
    const debutJob = lignes.slice(0, i).map((l, n) => [l, n]).reverse().find(([l]) => /^ {2}[\w-]+:\s*$/.test(l));
    const finJob = lignes.findIndex((l, n) => n > i && /^ {2}[\w-]+:\s*$/.test(l));
    const job = lignes.slice(debutJob?.[1] ?? 0, finJob === -1 ? undefined : finJob).join("\n");
    // Ancré sur une ligne entière : une garde mise en commentaire, ou suivie
    // d'un `|| …`, ne garde plus rien (relecture adverse de #723).
    if (!/^\s*if:\s*github\.ref\s*==\s*'refs\/heads\/main'\s*$/m.test(job)) {
      echouer(
        `${f}:${String(i + 1)} : le job qui reçoit ${SECRET} n'est pas gardé par` +
          ` if: github.ref == 'refs/heads/main'.\n  → lancé depuis une branche,` +
          ` il exécuterait le code de la branche avec la clé (#714, #723).`,
      );
    }
  }
}

/*
  4. Aucune clé dans le bundle : tout ce que Vite expose au navigateur est
  public. La clé de l'application est celle que chacun colle, jamais une
  variable de build.
*/
for (const f of code.filter((x) => x.startsWith("src/"))) {
  // Pas seulement « KEY » : `VITE_ANTHROPIC` ou `VITE_CLAUDE_TOKEN` seraient
  // tout aussi publics (relecture adverse de #723).
  const trouve = /\b(?:import\.meta\.env\.)?VITE_\w*(?:KEY|TOKEN|SECRET|ANTHROPIC|CLAUDE)\w*/.exec(lire(f));
  if (trouve) {
    echouer(
      `${f} lit ${trouve[0]} : une variable de build finit dans le site public.` +
        `\n  → la clé de l'application est celle de l'utilisateur (#673, #723).`,
    );
  }
}

/*
  5. Aucun secret commité. La clé factice des tests (`sk-ant-essai…`, 16
  caractères) est trop courte pour ressembler à une vraie.
*/
for (const f of suivis) {
  if (/\.(png|jpe?g|webp|ico|pdf|zip|woff2?|pbf)$/.test(f)) continue;
  let texte;
  try {
    texte = lire(f);
  } catch {
    continue;
  }
  if (/sk-ant-[A-Za-z0-9_-]{30,}/.test(texte)) {
    echouer(
      `${f} contient ce qui ressemble à une clé Anthropic.\n  → la retirer, la` +
        ` révoquer dans la console, et poser le secret par l'interface (AGENTS.md).`,
    );
  }
}

/*
  6. Aucun texte de Claude affiché sans vérification des nombres : un
  composant qui appelle `rediger` ou `repondre` appelle aussi
  `verdictDuTexte` (src/core/redactionClaude.ts).
*/
for (const f of code.filter((x) => x.startsWith("src/components/"))) {
  const texte = lire(f);
  if (/\b(rediger|repondre)\(/.test(texte) && !/\bverdictDuTexte\(/.test(texte)) {
    echouer(
      `${f} appelle Claude sans verdictDuTexte : un nombre inventé` +
        ` s'afficherait.\n  → le code calcule, Claude écrit, chaque nombre est` +
        ` revérifié (#673, #723).`,
    );
  }
}

/*
  7. Ce qui sort est déclaré : `api.anthropic.com` est dans le journal de ce
  qui sort et dans la CSP, et la CSP ne nomme aucun autre hôte d'Anthropic.
*/
const journal = lire("src/core/journalSortant.ts");
const csp = lire("deploy/csp.conf").split("\n").filter((l) => !l.trimStart().startsWith("#")).join("\n");
if (!/api\\\.anthropic\\\.com/.test(journal)) {
  echouer("src/core/journalSortant.ts ne déclare plus api.anthropic.com : un envoi à Claude ne serait plus montré dans « Ce qui sort » (#723).");
}
// `*` compris : `https://*.anthropic.com` ouvrirait tous les hôtes
// d'Anthropic (relecture adverse de #723).
const hotesAnthropic = csp.match(/https:\/\/[\w.*-]*anthropic\.com/g) ?? [];
if (!hotesAnthropic.includes("https://api.anthropic.com") || hotesAnthropic.some((h) => h !== "https://api.anthropic.com")) {
  echouer(
    `deploy/csp.conf autorise ${JSON.stringify(hotesAnthropic)} : attendu` +
      ` https://api.anthropic.com, et lui seul (#723).`,
  );
}

/*
  8. Chaque sous-agent porte ses interdits. AGENTS.md (Sécurité, incident du
  22/10) : « un sous-agent reçoit dans son prompt ce qui lui est interdit ».
  Sa définition fait partie de son prompt : un agent qui a `Bash` les nomme
  tous les quatre, et ne dépend plus de qui le lance.
*/
const INTERDITS = [
  [/worktree/i, "worktree"],
  [/node_modules/, "jonction vers node_modules"],
  [/npm ci/, "npm ci / install / build"],
  [/scratchpad/i, "rien de supprimé hors de son scratchpad"],
];
for (const f of suivis.filter((x) => /^\.claude\/agents\/[^/]+\.md$/.test(x))) {
  const texte = lire(f);
  // Sans ligne `tools:`, un agent hérite de tous les outils, Bash compris
  // (relecture adverse de #723). Une liste YAML sur plusieurs lignes est
  // lue jusqu'à la clé suivante.
  const bloc = /^tools:(.*(?:\n\s+-.*)*)/m.exec(texte);
  if (bloc && !/\bBash\b/.test(bloc[1])) continue;
  const manquants = INTERDITS.filter(([motif]) => !motif.test(texte)).map(([, nom]) => nom);
  if (manquants.length > 0) {
    echouer(
      `${f} a l'outil Bash mais ne nomme pas ce qui lui est interdit :` +
        ` ${manquants.join(", ")}.\n  → AGENTS.md, Sécurité ; incident du 22/10 (#723).`,
    );
  }
}

/*
  Limites, écrites plutôt que tues (relecture adverse de #723). Ces règles
  lisent du texte : elles gardent les écritures ordinaires, pas un
  contournement voulu. Ne sont pas vus aujourd'hui :
  - règle 1 : un appel hors de `src/` et `scripts/` (workflow, `tests/`,
    `vite.config.ts`), un import en gabarit, un sous-chemin du SDK, une URL
    sans schéma ou construite — la CSP n'autorise de toute façon que
    `api.anthropic.com` ;
  - règle 2 : un identifiant sans guillemets, en gabarit, ou de l'ancien
    nommage (`claude-3-5-…`) ;
  - règle 3 : `workflow_run`, `issue_comment`, `push` ; la clé lue par
    `secrets[...]`, `toJSON(secrets)` ou `secrets: inherit` ; une seconde
    étape qui la reçoit ;
  - règle 6 : un appelant hors de `src/components/`, ou un
    `verdictDuTexte(` présent seulement en commentaire ;
  - règle 8 : les quatre interdits nommés dans une phrase qui ne les
    interdit pas.
*/
export const resume =
  "le harnais Claude : points d'appel, modèle unique, clé du dépôt confinée, ni clé ni secret publiés, nombres vérifiés, sorties déclarées, interdits des agents";
