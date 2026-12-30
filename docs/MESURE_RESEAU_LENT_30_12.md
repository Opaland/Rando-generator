# Première visite sur un réseau lent, mesurée (#1111)

Mesuré le 30/12 dans Chromium sans tête, téléphone (Pixel 5), première visite,
la zone choisie sept secondes après l'ouverture. Les fichiers sont compressés
et servis par un petit serveur local à **400 kbit/s et 400 ms de latence**.

Le débit y est **commun à toutes les connexions**, page et service worker
compris. La limitation de Chromium (CDP) ne couvre que la page : les mesures
d'avant, prises avec elle, ne voyaient pas ce qui suit.

« Avant » est la 1.10.0. Une exécution de chaque, sans les tuiles du fond de
carte, qu'on ne télécharge pas ici et qui prendraient leur part du débit.

| | avant | après |
|---|---:|---:|
| la carte est là | 28,8 s | **15,4 s** |
| choisir le Rhône (0,8 Mo) : la zone s'ouvre | 53,9 s | **31,0 s** |
| choisir la Savoie (3,3 Mo) : la zone s'ouvre | 104,5 s | **81,6 s** |
| téléchargé pour l'installation hors ligne | 1,1 Mo | 0,45 Mo |

## Où passait le débit

L'installation hors ligne partait au chargement de la page. Elle prenait sa
part du débit à la carte, puis à la zone, et retéléchargeait les scripts que la
page venait de recevoir. Elle attend maintenant la carte et la zone, et prend
les scripts dans le cache du navigateur.

**Ce que ça coûte** : le hors-ligne est prêt après la zone et non pendant. Pour
la Savoie, une trentaine de secondes après son ouverture. Fermer l'onglet avant
remet l'installation à la visite suivante.

## Cocher un réseau sur une grosse zone

La Savoie, même banc que `MESURE_GROSSE_ZONE_30_12.md` (processeur ralenti ×4,
fenêtre de 1 280 × 800). Une exécution. Plus longue tâche bloquante, puis temps
bloqué en tout :

| | avant | après |
|---|---:|---:|
| montrer les internationaux | 1,9 / 2,9 s | **0,4 / 1,4 s** |
| les cacher | 1,8 / 2,6 s | **0,3 / 1,1 s** |
| montrer les GR | 1,9 / 2,4 s | **0,4 / 1,0 s** |
| les cacher | 1,7 / 2,2 s | **0,2 / 0,8 s** |
| cacher la quatrième case | 0,4 / 0,7 s | 0,4 / 0,8 s |
| la montrer de nouveau | 2,1 / 2,6 s | 1,9 / 2,3 s |

La carte reçoit les seuls chemins qui changent. Le dernier cas ne gagne rien :
il ajoute plus de 20 000 chemins, soit presque toute la zone, et tout repart.
Le nombre de chemins présents dans la carte est le même avant et après, dans
les six cas.

## Ce qui n'a pas bougé

- **Le poids des extraits.** Les écrire en binaire, sans perte, ferait gagner
  17 % sur la Savoie compressée (2,8 à 2,55 Mo de géométrie, plus le reste).
  Écarté : le fichier ne se lirait plus à l'œil, pour une dizaine de secondes.
- **Le premier affichage**, à 5,4 s : le script de l'application, 188 Ko.
