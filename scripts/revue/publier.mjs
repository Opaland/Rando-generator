#!/usr/bin/env node
/*
  La relecture adverse en CI (#714), le second job : **sans le modèle ni la
  clé**. Il valide ce que `relire.mjs` a rendu et écrit le commentaire.

    node scripts/revue/publier.mjs <resultat.json> <fichiers> <pr> <sortie.md>

  Lancé depuis une copie de `main` : ni le validateur ni ce script ne
  viennent de la PR relue.
*/
import { readFileSync, writeFileSync } from "node:fs";
import { validerConstats, commentaire } from "./constats.ts";

const [cheminResultat, cheminFichiers, pr, sortie] = process.argv.slice(2);
const fichiers = readFileSync(cheminFichiers, "utf8").split("\n").filter(Boolean);
let resultat = {};
try {
  resultat = JSON.parse(readFileSync(cheminResultat, "utf8"));
} catch {
  resultat = {};
}

const meta = {
  modele: typeof resultat.modele === "string" ? resultat.modele : "inconnu",
  coutDollars: typeof resultat.cout === "number" ? resultat.cout : null,
  pr: Number(pr),
};

let corps;
if (resultat.diff_vide === true) {
  corps = commentaire([], {}, meta).replace(
    "Aucun constat.",
    "Pas de relecture : GitHub n'a pas rendu de diff pour cette PR (trop gros, ou vide).",
  );
} else if (typeof resultat.trop_gros === "number") {
  corps = commentaire([], {}, meta).replace(
    "Aucun constat.",
    `Pas de relecture : le diff fait ${resultat.trop_gros} caractères, au-delà de la borne de coût (\`relire.mjs\`).`,
  );
} else if (resultat.stop_reason === "refusal" || resultat.stop_reason === "max_tokens") {
  corps = commentaire([], {}, meta).replace(
    "Aucun constat.",
    `Pas de relecture exploitable (arrêt « ${resultat.stop_reason} »).`,
  );
} else {
  const { constats, rejets, illisible } = validerConstats(resultat.constats, fichiers);
  corps = commentaire(constats, rejets, meta);
  if (illisible) corps = corps.replace("Aucun constat.", "Réponse illisible : aucun constat retenu.");
}
writeFileSync(sortie, corps);
