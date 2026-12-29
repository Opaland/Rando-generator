#!/usr/bin/env node
/*
  Quelle part des chemins balisés dit sa largeur dans OpenStreetMap (#1115).

    node scripts/largeur-des-chemins.mjs               les lieux de la mesure
    node scripts/largeur-des-chemins.mjs Isère Loire   ceux-là seulement

  Une mesure, pas une porte : elle interroge Overpass, qui refuse souvent. Un
  lieu sans réponse s'écrit « aucune réponse », et le script sort en 1.
  Les longueurs sont additionnées par le serveur : rien à télécharger.
  `LARGEUR_MIROIR` impose un miroir.
*/
import { setTimeout as attendre } from "node:timers/promises";
import { fetchOverpass } from "../src/core/overpass.ts";

const DEPARTEMENTS = ["Loire", "Isère", "Finistère", "Hérault", "Vosges", "Yvelines"];
/** Essais par lieu, et l'attente entre deux. Jugement (§2) : ne change que la durée. */
const ESSAIS = 8;
const ATTENTE_MS = 15_000;

const voulus = process.argv.slice(2);
const lieux = voulus.length > 0 ? voulus : DEPARTEMENTS;

/** Chaque part : son nom, et le filtre Overpass qui la choisit. */
const PARTS = {
  total: "",
  width: '["width"]',
  est_width: '["est_width"][!"width"]',
  surface: '["surface"]',
  sentier: '["highway"~"^(path|track|footway|bridleway|steps)$"]',
  sentier_width: '["highway"~"^(path|track|footway|bridleway|steps)$"]["width"]',
};

const requete = (lieu) => `[out:json][timeout:170];
area["boundary"="administrative"]["admin_level"="6"]["name"="${lieu}"]->.a;
relation["route"~"^(hiking|foot)$"](area.a)->.r;
way(r.r)(area.a)->.w;
${Object.entries(PARTS)
  .map(([nom, filtre]) => `way.w${filtre}->.p; make ${nom} n=p.count(ways),m=p.sum(length()); out;`)
  .join("\n")}`;

const MIROIR = process.env.LARGEUR_MIROIR;
const options = {
  ...(MIROIR ? { mirrors: [MIROIR] } : {}),
  fetchFn: (url, init) =>
    fetch(url, { ...init, headers: { ...init.headers, "User-Agent": "Sentiers (mesure des largeurs)" } }),
};

async function interroger(lieu) {
  for (let essai = 1; essai <= ESSAIS; essai += 1) {
    try {
      return await fetchOverpass(requete(lieu), options);
    } catch (e) {
      console.error(`${lieu}, essai ${essai} : ${e.message}`);
      if (essai < ESSAIS) await attendre(ATTENTE_MS);
    }
  }
  return null;
}

const pc = (a, b) => `${((100 * a) / b).toFixed(1)} %`;

console.log("| Département | Longueur | `width` | `est_width` seul | `surface` | `width`, sentiers seuls |");
console.log("|---|---|---|---|---|---|");
for (const lieu of lieux) {
  const reponse = await interroger(lieu);
  const m = Object.fromEntries((reponse?.elements ?? []).map((e) => [e.type, Number(e.tags.m)]));
  if (!m.total) {
    console.log(`| ${lieu} | aucune réponse | | | | |`);
    process.exitCode = 1;
    continue;
  }
  console.log(
    `| ${lieu} | ${Math.round(m.total / 1000)} km | ${pc(m.width, m.total)} | ${pc(m.est_width, m.total)} | ${pc(m.surface, m.total)} | ${pc(m.sentier_width, m.sentier)} |`,
  );
}
