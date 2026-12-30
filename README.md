# Portfolio

Mon portfolio : **[portfolio.norlide.com](https://portfolio.norlide.com/)**, en français et en [anglais](https://portfolio.norlide.com/en/). Mon studio : [norlide.com](https://norlide.com/).

Les quatre apps y sont posées côte à côte sur leurs appareils, avec leurs vrais écrans. Pointer une app assombrit les autres,
un clic ouvre le projet, et chacun se manipule :

| Projet | À essayer | D’où cela vient |
| --- | --- | --- |
| [Track](https://github.com/norlide/Track) | glisser le long de 72 séances de développé couché : la courbe s’allume, la barre se charge comme ce jour-là | les données de démonstration et la formule de l’app (`src/data/bench.json`, `src/lib/e1rm.ts`) |
| [Halte](https://github.com/vidgame/letec-plus) | une journée de tous les bus et métros de Wallonie | les horaires officiels du TEC (`tools/build_network.py`) |
| Voxline | une conversation transcrite, traduite, mot par mot | une vraie analyse de l’app (`src/data/dialogue.json`) |
| [Octet](https://github.com/norlide/octet) | parcourir les fichiers de mes dépôts publics | l’algorithme et les couleurs de l’app (`src/lib/treemap.ts`) |

## Développer

Node 22, et Python 3.11 pour les horaires.

```sh
npm install
npm run dev            # http://localhost:5173
npm test               # calculs : carte d’Octet, 1RM, disques, réseau, dernières modifications
npm run build          # site statique dans dist/
npm run data           # taille du code, commits par jour, derniers commits, tests, versions : src/data/projects.json et tree.json
npm run data:network   # horaires TEC du jour (environ 90 Mo téléchargés) : public/data/network.bin
```

Vite et TypeScript, sans framework. Le HTML est écrit au moment du build (`src/site/render.ts`), les scripts n’ajoutent que ce
qui bouge. Les textes des deux langues sont dans `src/site/copy.ts`.

- **Photo des quatre apps** (`src/projects.ts`) : rendue une fois pour toutes avec Blender par `tools/lineup.py`, à partir des
  captures de `public/img`. Le script donne une image écrans éteints, les écrans allumés de chaque app, chaque app seule pour les
  téléphones, et leur place dans l’image (`src/data/lineup.json`). À relancer quand une capture change ; la publication n’en a pas besoin.
- **Dernières modifications** (`src/news.ts`) : le navigateur du visiteur demande à l’API publique de GitHub les derniers commits
  de chaque projet public, sans clé, au plus toutes les dix minutes. Une notification dit ce qui a changé depuis sa dernière
  visite ; la date de cette visite reste dans son navigateur. Si GitHub ne répond pas, la liste de la dernière publication reste affichée.
- **Langue** (`public/langue.js`) : une page française s’ouvre en anglais si le navigateur n’est pas en français. Un clic sur la
  langue est retenu dans le cookie `norlide_lang`, commun à norlide.com, qui héberge aussi la page de confidentialité.
- **Carte de Halte** (`src/netview.ts`, `src/net.worker.ts`) : les lignes sont dessinées en dehors du fil principal, la page ne
  se fige donc pas pendant un zoom.
- **Scène de Track** (`src/demos/stage.ts`, `src/demos/stage3d.ts`) : three.js, chargé seulement à l’approche de la section, et
  seulement avec une vraie carte graphique (`src/demos/gpu.ts`). Le défilement ne fait que reculer la caméra, il ne change
  jamais la séance ; rien n’est redessiné quand rien ne bouge. Sans 3D ou avec les animations
  réduites, des images fixes : `track-plate*.webp`, et une `track-bar-*.webp` par charge.
- **Logo de Track** (`src/data/track-logo.ts`) : tracé à partir de `logo.png` de l’app, mis en relief sur les disques. Le film
  (`public/video/`) et les slogans viennent du site officiel de Track.
- **Couleurs** : celles des apps. Track : argent `#d3d7de` (icône), nuit `#09090b`, cyan `#06b6d4`, violet `#b47af9` (records), orange `#f97316` (repos).

## Mise en ligne

Le workflow `.github/workflows/publish.yml` publie la page à chaque envoi sur `main`, et chaque nuit avec des chiffres et des
horaires à jour, sur le Worker Cloudflare `portfolio` (`wrangler.jsonc` : fichiers statiques, et `src/media.ts` pour lire le film par morceaux, ce que Safari exige). À régler une fois :

1. **Cloudflare → Workers et Pages → portfolio → Paramètres → Compilations → Jeton API pour CI/CD externe** : créer un jeton limité à ce Worker.
2. **GitHub → Settings → Secrets and variables → Actions** : deux secrets, `CLOUDFLARE_API_TOKEN` (ce jeton) et `CLOUDFLARE_ACCOUNT_ID` (l’identifiant du compte).
3. Lancer **Actions → Page → Run workflow**, puis ajouter le domaine personnalisé `portfolio.norlide.com` au Worker (l’adresse `workers.dev`, qui contient le nom du compte, est désactivée).

**Voxline** : tant que son dépôt est privé, la page annonce la bêta, sans lien. Dès qu’il devient public, la publication suivante
ajoute d’elle-même le lien, la version et ses fichiers dans la carte d’Octet.

## Crédits

- Horaires : LETEC – Open Data via Belgian Mobility, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), simplifiés.
  Halte est une app indépendante et non officielle, sans lien avec LETEC (TEC), l’OTW ou Belgian Mobility.
- Fond de carte des captures de Halte : [OpenFreeMap](https://openfreemap.org/) © OpenMapTiles, données © contributeurs OpenStreetMap.
- 3D : [three.js](https://threejs.org/), licence MIT.
- Polices : [Anybody](https://github.com/Etcetera-Type-Co/Anybody) et [Hanken Grotesk](https://github.com/marcologous/hanken-grotesk), licence OFL.
