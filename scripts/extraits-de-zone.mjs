#!/usr/bin/env node
/*
  Les extraits de zone que le site sert (#915).

    node scripts/extraits-de-zone.mjs extraire <dossier> [zone…]
    node scripts/extraits-de-zone.mjs publier <source> <destination>

  `extraire` pose à Overpass la même question que l'application, une zone à
  la fois, avec une pause : tout ensemble, moins d'un gigaoctet, le repère
  quotidien que donne la documentation d'Overpass. Une zone refusée, tronquée
  ou vide est redemandée une fois, à la fin ; sinon elle **garde son extrait
  précédent** : mieux vaut une semaine de plus qu'un département amputé. Sort en 1 si aucune zone n'a répondu.

  `publier` ne copie que des extraits relus avec succès, sous le nom d'une
  zone connue : tout autre fichier serait servi sur l'origine du site.
*/
import { existsSync, lstatSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { setTimeout as attendre } from "node:timers/promises";
import {
  ZONES,
  buildZoneQuery,
  delaiDeReessai,
  fetchOverpass,
  parseOverpassResponse,
  relationsPerdues,
} from "../src/core/overpass.ts";
import { annoncerLaTaille, ecrireLExtrait, relireLExtrait } from "../src/core/extraitDeZone.ts";
import { SCHEMA_ZONE } from "../src/db/database.ts";

/** Entre deux zones : laisser le serveur rendre le créneau. Jugement (§2). */
const PAUSE_MS = Number(process.env.EXTRAITS_PAUSE_MS ?? 60_000);

/** Un autre miroir que ceux de l'application, pour un essai à la main. */
const MIROIR = process.env.EXTRAITS_MIROIR;

/*
  Un agent nommé, sans adresse ni contact : sans lui, overpass-api.de répond
  406 à celui de Node (`sources-reelles.mjs`). Le premier passage, le 27/12,
  l'avait oublié : zéro zone sur trente-deux.
*/
const AGENT = "Sentiers (extraits de zone hebdomadaires)";

/** Essais par miroir quand il demande d'attendre. Jugement (§2). */
const ESSAIS = 4;
/**
 * Au-delà, on n'attend pas sur place : la zone repasse à la fin. Le délai de
 * `fetchOverpass` (180 s) court pendant ces attentes.
 */
const ATTENTE_MAX_S = 20;

/**
 * Demande en se nommant, et attend le délai que le serveur annonce.
 *
 * L'application, elle, rend la main tout de suite : quelqu'un regarde
 * l'écran. Ici personne n'attend, et redemander dans une minute sans tenir
 * compte du délai recommençait à zéro.
 */
async function demander(url, init) {
  for (let essai = 1; ; essai += 1) {
    const reponse = await fetch(url, { ...init, headers: { ...init.headers, "User-Agent": AGENT } });
    if (reponse.ok) return reponse;
    const delai = delaiDeReessai(reponse.headers.get("Retry-After"));
    console.log(`  ${new URL(url).host} : HTTP ${reponse.status}${delai === null ? "" : `, attendre ${delai} s`}`);
    if (delai === null || delai > ATTENTE_MAX_S || essai === ESSAIS) return reponse;
    await attendre(Math.min(delai * essai, ATTENTE_MAX_S) * 1000);
  }
}

const options = { fetchFn: demander, ...(MIROIR ? { mirrors: [MIROIR] } : {}) };

const [mode, source, ...reste] = process.argv.slice(2);

async function extraire(dossier, voulues) {
  mkdirSync(dossier, { recursive: true });
  const zones = ZONES.filter((z) => voulues.length === 0 || voulues.includes(z.id));
  let ecrites = 0;
  let premiere = true;
  const file = zones.map((zone) => ({ zone, dernier: false }));
  for (const { zone, dernier } of file) {
    if (!premiere) await attendre(PAUSE_MS);
    premiere = false;
    try {
      const fetchedAt = new Date().toISOString();
      const reponse = await fetchOverpass(buildZoneQuery(zone.id), options);
      const itineraries = parseOverpassResponse(reponse, fetchedAt);
      if (reponse.remark !== undefined) throw new Error(`réponse tronquée (${reponse.remark})`);
      if (itineraries.length === 0) throw new Error("aucun itinéraire");
      const texte = ecrireLExtrait({
        zoneKey: zone.id,
        label: zone.label,
        fetchedAt,
        schema: SCHEMA_ZONE,
        partielle: false,
        perdues: relationsPerdues(reponse, itineraries).length,
        itineraries,
      });
      writeFileSync(join(dossier, `${zone.id}.json`), texte);
      ecrites += 1;
      console.log(`${zone.id} : ${itineraries.length} itinéraires, ${(texte.length / 1e6).toFixed(1)} Mo`);
    } catch (erreur) {
      console.log(`${zone.id} : ${dernier ? "gardée telle quelle" : "à redemander"} — ${erreur instanceof Error ? erreur.message : String(erreur)}`);
      if (!dernier) file.push({ zone, dernier: true });
    }
  }
  console.log(`${ecrites} zone(s) sur ${zones.length} écrite(s).`);
  if (ecrites === 0) process.exitCode = 1;
}

function publier(depuis, vers) {
  mkdirSync(vers, { recursive: true });
  let copies = 0;
  for (const { id } of ZONES) {
    const chemin = join(depuis, `${id}.json`);
    if (!existsSync(chemin) || !lstatSync(chemin).isFile()) continue;
    const texte = readFileSync(chemin, "utf8");
    // Une zone d'un ancien schéma ferait tout télécharger pour rien.
    if (relireLExtrait(texte, id)?.schema !== SCHEMA_ZONE) {
      console.log(`${id} : écarté, illisible ou d'une autre version.`);
      continue;
    }
    writeFileSync(join(vers, `${id}.json`), annoncerLaTaille(texte));
    copies += 1;
  }
  console.log(`${copies} extrait(s) publié(s).`);
}

if (mode === "extraire" && source) await extraire(source, reste);
else if (mode === "publier" && source && reste[0]) publier(source, reste[0]);
else {
  console.error("usage : extraits-de-zone.mjs extraire <dossier> [zone…] | publier <source> <destination>");
  process.exit(2);
}
