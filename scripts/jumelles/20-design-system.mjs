import { lire, echouer, CSS } from "./_socle.mjs";

/*
  ===========================================================================
  Vingtième famille : les jetons du thème clair, et leur tableau dans
  `docs/DESIGN_SYSTEM.md`.
  ===========================================================================

  L'audit du 02/12 a trouvé un document qui annonçait 19 couleurs et
  8 paliers de texte quand le code en tenait 31 et 13 (#731). Personne ne
  relit un tableau qui a l'air complet (§4bis).

  Deux sens, sinon la garde n'en est qu'une moitié :
  - un jeton du `:root` absent du document, ou d'une autre valeur ;
  - un jeton du document qui n'existe plus.

  Ce qu'elle ne garde pas, et c'est dit : la justesse du rôle écrit en face.
  Le thème sombre et le gros texte redéfinissent une partie de ces valeurs ;
  le document renvoie au CSS plutôt que de les recopier.
*/
const DOC = "docs/DESIGN_SYSTEM.md";

const css = lire(CSS).replace(/\/\*[\s\S]*?\*\//g, "");
const racine = /(?:^|\n):root \{([^}]*)\}/.exec(css);
if (!racine) {
  echouer(`${CSS} : le bloc \`:root\` du thème clair est introuvable.`);
}

const unie = (valeur) => valeur.trim().split(/\s+/).join(" ");

const duCode = new Map(
  [...racine[1].matchAll(/(--[a-z0-9-]+)\s*:\s*([^;]+);/g)].map((m) => [
    m[1],
    unie(m[2]),
  ]),
);
const duDocument = new Map(
  [...lire(DOC).matchAll(/^\| `(--[a-z0-9-]+)` \| `([^`]+)` \|/gm)].map((m) => [
    m[1],
    unie(m[2]),
  ]),
);

// Un plancher : deux listes vides seraient d'accord.
if (duCode.size < 50) {
  echouer(
    `${CSS} : ${String(duCode.size)} jeton(s) lu(s) dans \`:root\`, plus de` +
      ` cinquante attendus. Le motif de lecture ne correspond plus.`,
  );
}

const desaccords = [];
for (const [nom, valeur] of duCode) {
  if (!duDocument.has(nom)) desaccords.push(`${nom} : absent du document`);
  else if (duDocument.get(nom) !== valeur) {
    desaccords.push(
      `${nom} : \`${valeur}\` dans le code, \`${duDocument.get(nom)}\` dans le document`,
    );
  }
}
for (const nom of duDocument.keys()) {
  if (!duCode.has(nom)) desaccords.push(`${nom} : n'existe plus dans le code`);
}

if (desaccords.length > 0) {
  echouer(
    `${DOC} ne dit plus ce que ${CSS} tient :\n` +
      desaccords.map((d) => `  - ${d}`).join("\n") +
      `\n\n  → corriger le tableau, et relire le rôle écrit en face.`,
  );
}

export const resume = `${String(duCode.size)} jetons du thème clair, tous dans ${DOC} avec leur valeur`;
