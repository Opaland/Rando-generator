#!/usr/bin/env bash
# État du dernier déploiement de main, au démarrage de session.
#
# Le protocole de développement demande de vérifier le déploiement à chaque
# itération. Sur une session entière, je ne l'ai fait qu'à la fin : une
# consigne qu'on peut oublier finit par être oubliée. Ici, elle arrive sans
# qu'on la demande.
set -uo pipefail
cd "$(git rev-parse --show-toplevel 2>/dev/null || echo .)" || exit 0

message() { jq -nc --arg m "$1" '{hookSpecificOutput:{hookEventName:"SessionStart",additionalContext:$m}}'; }

depot=$(git config --get remote.origin.url 2>/dev/null | sed -E 's#.*github\.com[:/]([^/]+/[^/.]+)(\.git)?$#\1#')
[ -n "$depot" ] || exit 0

# gh n'est pas disponible partout (l'environnement distant ne l'a pas) :
# sans lui, on le dit au lieu de laisser croire que tout va bien.
if ! command -v gh >/dev/null 2>&1; then
  message "Déploiement de main : non vérifié au démarrage (gh absent). Le vérifier via les outils GitHub avant de committer — c'est l'étape que j'ai sautée pendant toute une session."
  exit 0
fi

# Vingt runs, et non trois : « Relecture Claude » tourne à chaque PR, et trois
# de ses runs suffisaient à pousser un déploiement en échec hors de la fenêtre.
#
# `--event push` : seule une poussée dit l'état de la branche. Un lancement
# manuel de « Relecture Claude » sur `main`, en échec sur son plafond de
# dépense, a fait annoncer un déploiement rouge le 26/12 (#968).
etat=$(gh run list --repo "$depot" --branch main --event push --limit 20 \
  --json name,conclusion,headSha,createdAt 2>/dev/null) || etat=""

if [ -z "$etat" ] || [ "$etat" = "[]" ]; then
  message "Déploiement de main : état indisponible. À vérifier à la main."
  exit 0
fi

# Le dernier run de chaque workflow, et lui seul : un échec réparé depuis
# n'est plus l'état de main.
derniers=$(printf '%s' "$etat" | jq -c 'group_by(.name) | map(max_by(.createdAt)) | sort_by(.name)')

# Un run en cours a une conclusion VIDE dans `gh run list --json`, pas `null` :
# ne connaître que `null` a fait annoncer « EN ÉCHEC » une CI qui tournait
# encore (26/12, tests/unit/etatDeploiement.test.ts).
rouge=$(printf '%s' "$derniers" | jq -r '[.[] | select((.conclusion // "") != "" and .conclusion != "success")] | length')
# `join` dans jq, et non `paste -d' · '` : paste prend sa liste de délimiteurs
# octet par octet, et le point médian en fait deux.
resume=$(printf '%s' "$derniers" | jq -r 'map("\(.name): \(if (.conclusion // "") == "" then "en cours" else .conclusion end)") | join(" · ")')

if [ "$rouge" -gt 0 ]; then
  message "⚠ Déploiement de main EN ÉCHEC — $resume. Ne rien empiler dessus : corriger d'abord (voir CLAUDE.md, « ce qui vaut arrêt »)."
else
  message "Déploiement de main : $resume"
fi
