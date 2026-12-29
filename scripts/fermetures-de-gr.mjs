#!/usr/bin/env node
/*
  Combien de chemins de GR OpenStreetMap dit fermés (#1100).

    node scripts/fermetures-de-gr.mjs                  les lieux de l'issue
    node scripts/fermetures-de-gr.mjs --detail         et chaque chemin fermé
    node scripts/fermetures-de-gr.mjs Isère "GR 7"     ceux-là seulement

  Une mesure, pas une porte : elle interroge Overpass, qui refuse souvent. Un
  lieu sans réponse s'écrit « aucune réponse », et le script sort en 1.
  `FERMETURES_MIROIR` impose un miroir.
*/
import { setTimeout as attendre } from "node:timers/promises";
import { fetchOverpass } from "../src/core/overpass.ts";
import { releve } from "./fermetures/etiquettes.ts";

const DEPARTEMENTS = ["Alpes-Maritimes", "Hérault", "Finistère", "Hautes-Alpes", "Isère"];
const GR = ["GR 52A", "GR 653A", "GR 7", "GR 34"];
/** Essais par lieu, et l'attente entre deux. Jugement (§2) : ne change que la durée. */
const ESSAIS = 8;
const ATTENTE_MS = 15_000;

const detail = process.argv.includes("--detail");
const voulus = process.argv.slice(2).filter((a) => a !== "--detail");
const lieux = voulus.length > 0 ? voulus : [...DEPARTEMENTS, ...GR];

const SORTIE = "out tags center;";
function requete(lieu) {
  if (/^GR/.test(lieu)) {
    // La souche peut n'avoir que des filles (GR 34) : on descend de trois rangs.
    return `[out:json][timeout:120];
relation["route"="hiking"]["ref"="${lieu}"]->.r0;
rel(r.r0)->.r1; rel(r.r1)->.r2; rel(r.r2)->.r3;
(way(r.r0); way(r.r1); way(r.r2); way(r.r3););
${SORTIE}`;
  }
  return `[out:json][timeout:120];
area["boundary"="administrative"]["admin_level"="6"]["name"="${lieu}"]->.a;
relation["route"="hiking"]["network"~"^(nwn|iwn)$"](area.a)->.r;
way(r.r)(area.a);
${SORTIE}`;
}

const MIROIR = process.env.FERMETURES_MIROIR;
const options = {
  ...(MIROIR ? { mirrors: [MIROIR] } : {}),
  fetchFn: (url, init) =>
    fetch(url, { ...init, headers: { ...init.headers, "User-Agent": "Sentiers (mesure des fermetures)" } }),
};

async function interroger(lieu) {
  for (let essai = 1; essai <= ESSAIS; essai += 1) {
    try {
      return await fetchOverpass(requete(lieu), options);
    } catch {
      if (essai < ESSAIS) await attendre(ATTENTE_MS);
    }
  }
  return null;
}

for (const lieu of lieux) {
  const r = releve(await interroger(lieu));
  if (r === null) {
    console.log(`\n## ${lieu} : aucune réponse`);
    process.exitCode = 1;
    continue;
  }
  console.log(`\n## ${lieu} : ${r.total} chemins de GR, ${r.fermes.length} fermés à pied, dont ${r.fermesDates} datés (check_date)`);
  for (const [nom, chemins] of Object.entries(r.parEtiquette)) console.log(`- ${nom} : ${chemins.length}`);
  if (!detail) continue;
  const signales = new Set(Object.values(r.parEtiquette).flat());
  for (const { id, tags, center } of signales) {
    console.log(`  way/${id} ${center ? `${center.lat},${center.lon}` : ""} ${JSON.stringify(tags)}`);
  }
}
