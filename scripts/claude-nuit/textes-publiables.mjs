#!/usr/bin/env node
/*
  Copie, d'un dossier de textes de la nuit vers un autre, les seuls fichiers
  publiables (`fichierPubliable`) : des fichiers ordinaires — pas de lien
  symbolique —, nommés d’après une fonction déclarée, en .json, et dont le
  contenu est un objet JSON. Le reste est écarté et nommé dans la sortie (revue du 07/12).

    node scripts/claude-nuit/textes-publiables.mjs <source> <destination>

  Une source absente n'est pas une erreur : aucun texte n'a encore été écrit.
*/
import { copyFileSync, existsSync, lstatSync, mkdirSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fichierPubliable } from "../../src/core/textesDeNuit.ts";
import { REGISTRE } from "./registre.ts";

// Les noms déclarés, lus dans le registre lui-même : ni recopiés ni devinés (#841).
const declares = new Set(REGISTRE.map((f) => f.nom));

const [source, destination] = process.argv.slice(2);
if (!source || !destination) {
  console.error("usage : node scripts/claude-nuit/textes-publiables.mjs <source> <destination>");
  process.exit(2);
}
mkdirSync(destination, { recursive: true });
const copies = [];
const ecartes = [];
for (const nom of existsSync(source) ? readdirSync(source) : []) {
  const chemin = join(source, nom);
  let objet = false;
  if (fichierPubliable(nom, declares) && lstatSync(chemin).isFile()) {
    try {
      const lu = JSON.parse(readFileSync(chemin, "utf8"));
      objet = lu !== null && typeof lu === "object" && !Array.isArray(lu);
    } catch {
      objet = false;
    }
  }
  if (objet) {
    copyFileSync(chemin, join(destination, nom));
    copies.push(nom);
  } else {
    ecartes.push(nom);
  }
}
console.log(`${copies.length} fichier(s) de textes copié(s)${ecartes.length ? ` ; écartés : ${ecartes.join(", ")}` : ""}.`);
