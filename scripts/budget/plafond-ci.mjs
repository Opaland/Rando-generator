#!/usr/bin/env node
/*
  Le plafond de la clé du dépôt (issue #724), vérifié **avant** tout appel,
  dans un job sans la clé :

    node scripts/budget/plafond-ci.mjs

  Lit dans l'API d'Actions les passages du jour (UTC) des flux qui
  reçoivent `ANTHROPIC_API_KEY` (`FLUX_A_CLE`) et sort en erreur au-delà de
  `PLAFOND_CI` : le job suivant, celui qui a la clé, ne part pas. Un passage
  refusé ici compte lui aussi : le plafond se tient plus tôt, jamais plus
  tard.

  Variables : `GH_TOKEN`, `GITHUB_REPOSITORY`, `GITHUB_RUN_ID` (posées par
  Actions).
*/
import { appendFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { PLAFOND_CI, depasse, passagesDuJour } from "./plafond.ts";

const depot = process.env.GITHUB_REPOSITORY;
const courant = Number(process.env.GITHUB_RUN_ID);
const jour = new Date().toISOString().slice(0, 10);
const passages = [];
for (let page = 1; page <= 10; page++) {
  const lot = JSON.parse(
    execFileSync(
      "gh",
      ["api", `repos/${depot}/actions/runs?created=>=${jour}&per_page=100&page=${page}`, "--jq", ".workflow_runs | map({id, head_branch, path, created_at, conclusion})"],
      { encoding: "utf8" },
    ),
  );
  passages.push(...lot);
  if (lot.length < 100) break;
}
const compte = passagesDuJour(passages, jour, courant);
console.log(`${compte} passage(s) des flux à clé aujourd'hui (${jour}, UTC), plafond ${PLAFOND_CI}.`);
if (depasse(compte)) {
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `depasse=${compte}\n`);
  console.error(`Plafond de la clé du dépôt atteint : ${compte} passages aujourd'hui. Aucun appel à Claude.`);
  process.exit(1);
}
