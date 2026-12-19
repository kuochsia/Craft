# Guide du projet

Ce document donne aux personnes et aux assistants IA une carte du projet, de ses modules et de leurs contrats. Il évite d’avoir à relire tous les scripts pour comprendre où intervenir.

> **Règle de maintenance :** tout changement structurel doit mettre ce guide à jour dans la même modification. La consigne est également dans [`AGENTS.md`](AGENTS.md), le fichier d’instructions à lire en premier par un agent de code.

## Vue d’ensemble

Le projet est une expérience Minecraft en 3D, exécutée dans le navigateur avec Three.js. Il n’y a actuellement ni bundler, ni gestionnaire de dépendances, ni suite de tests automatisés dans le dépôt. Les pages HTML chargent des scripts classiques qui exposent leurs API sur `window`.

La page principale est [`index.html`](index.html). [`end.html`](end.html) est une scène séparée pour l’End. Les éditeurs de blocs, d’herbe et d’armes sont des pages autonomes.

Pour lancer localement, servir la racine du dépôt avec un serveur HTTP statique et ouvrir `index.html`. Les scripts, textures dessinées sur canvas et liens entre pages utilisent des chemins relatifs.

## Carte des fichiers

| Chemin | Responsabilité |
| --- | --- |
| [`index.html`](index.html) | Scène principale, interface et menus, création des personnages et du décor, monde fini, caméra, boucle d’animation et commandes propres à cette page. Une grande partie de l’orchestration est en JavaScript inline. |
| [`end.html`](end.html) | Scène de l’End, îles/blocs instanciés minables, rencontre et scénario de fin avec le dragon (œuf de l’End, cadrage cinématique), caméra, chute dans le vide et réapparition des joueurs. Sa boucle de jeu est indépendante de celle d’`index.html`. |
| [`blocks/blocks.js`](blocks/blocks.js) | Registre `MinecraftBlocks`, création de matériaux, textures, meshes et icônes, blocs personnalisés et persistance des blocs de l’éditeur. |
| [`blocks/block-world.js`](blocks/block-world.js) | Monde de blocs : placement, minage, ciblage, durabilité, collisions du terrain, chunks, champs de voxels instanciés minables, végétation, arbres, collines, maison du villageois, feu, TNT et interactions de personnages. |
| `blocks/<id>.js` | Définition et enregistrement d’un bloc. Les définitions chargées par une page doivent précéder `blocks/block-world.js` dans le HTML. |
| [`blocks/dirt.js`](blocks/dirt.js) | Définition procédurale du bloc de terre, requise par le terrain minable d’`index.html`. |
| [`blocks/block-editor.html`](blocks/block-editor.html) | Éditeur visuel de blocs. Utilise le registre et la sauvegarde de `blocks/blocks.js`. |
| [`characters/character-model.js`](characters/character-model.js) | Modèle commun Alex/Steve, armes, saut, gravité, collisions et déplacement. Expose `MinecraftCharacterModel`. |
| `characters/alex.js`, `characters/steve.js` | Apparences/configurations d’Alex et Steve ; exposent leurs constructeurs sous `MinecraftCharacters`. |
| [`characters/villager.js`](characters/villager.js) | Modèle et comportement du villageois. |
| [`characters/chicken.js`](characters/chicken.js) | Modèle, déplacement aléatoire, suivi et collisions propres aux poulets. |
| [`characters/sheep.js`](characters/sheep.js) | Modèle, teinte et repousse de laine, promenade, collisions et gravité dans les trous ; change de direction au contact d’un obstacle sans sauter et garde la tête/pattes immobiles au repos. |
| [`characters/pig.js`](characters/pig.js) | Modèle, teinte de peau, promenade, fouille, collisions et gravité dans les trous ; change de direction au contact d’un obstacle sans sauter et garde la tête/pattes immobiles au repos. |
| [`characters/cow.js`](characters/cow.js) | Modèle, teinte du pelage, promenade, collisions et gravité dans les trous ; change de direction au contact d’un obstacle sans sauter et garde la tête/pattes immobiles au repos. |
| [`characters/enderman.js`](characters/enderman.js) | Modèle, IA, téléportation, collisions avec les personnages/le terrain minable, gravité dans les trous et état agressif de l’Enderman dans `end.html`. |
| [`characters/ender-dragon.js`](characters/ender-dragon.js) | Modèle de l’Ender dragon utilisé dans l’End. |
| [`shared/character-camera-controls.js`](shared/character-camera-controls.js) | Contrôles de caméra et conversion des touches en déplacement. Expose `MinecraftCharacterCameraControls`. |
| [`weapons/inventory.js`](weapons/inventory.js) | Inventaires, sélection arme/bloc, modèle en main et routage des actions vers `MinecraftBlockWorld`. |
| `weapons/<id>.js`, `weapons/weapon-motion.js` | Modèles et animations des armes. Ils enregistrent leurs définitions dans `MinecraftWeapons`. |
| [`vegetation/grass.js`](vegetation/grass.js) | Herbe décorative à deux panneaux croisés, instances groupées, cibles minables reliées aux instances et preset éditable, sauvegardé dans `localStorage`. Le preset par défaut est stable et peut être fourni par `grass-preset.js`. |
| [`vegetation/grass-preset.js`](vegetation/grass-preset.js) | Configuration JavaScript du preset d’herbe exporté depuis l’éditeur ; chargée avant `grass.js` dans la scène et l’éditeur. |
| [`vegetation/grass-editor.html`](vegetation/grass-editor.html) | Éditeur du preset d’herbe avec sauvegarde locale et export du fichier `grass-preset.js`. |
| [`world/world-design.js`](world/world-design.js) | Génération déterministe de l’île finie : plaine centrale, collines, crêtes montagneuses, lac, niveau de l’océan et limites de terrain. |

## Chargement des scripts

Les balises `<script>` sont des scripts classiques : leur ordre est une dépendance d’exécution, pas seulement un classement.

Dans `index.html`, l’ordre important est :

1. Three.js (`r128`) et les utilitaires d’armes.
2. `characters/character-model.js`, puis Alex, Steve, villageois, poulets, moutons, cochons et vaches.
3. `vegetation/grass-preset.js`, puis `vegetation/grass.js` et `world/world-design.js` avant l’initialisation inline de la scène.
4. `blocks/blocks.js`, puis les définitions de blocs, dont `grass.js` et `dirt.js`.
5. `blocks/block-world.js` après toutes les définitions de blocs.
6. `weapons/inventory.js` après le monde de blocs, puis `shared/character-camera-controls.js`.
7. Le script inline qui construit la scène et démarre la boucle.

`end.html` partage les scripts des personnages, armes et blocs, mais construit sa propre scène et sa propre boucle. `characters/enderman.js` est chargé après le modèle commun et avant le script inline de la scène. Il ne crée pas le terrain infini minable de la page principale. Si une nouvelle page appelle `createMineableTerrain`, elle doit charger les définitions `grass` et `dirt` avant `blocks/block-world.js`.

## API globales principales

| API | Définie par | Usage |
| --- | --- | --- |
| `window.MinecraftBlocks` | `blocks/blocks.js` | `get(id)`, `getAll()`, `register(def)`, `createBlockMesh(THREE, def, options)` et sauvegarde des blocs personnalisés. |
| `window.MinecraftBlockWorld` | `blocks/block-world.js` | `spawnBlock`, `createMineableTerrain`, `registerMineableInstancedIsland`, `registerMineableVegetation`, `getTerrainFloorHeight`, `collidesWithTerrain`, `findNearestGroundPosition`, `buildVillagerHouse`, `buildDecorativeStructures`, `setupBlockInteraction`, `triggerAction`, `update` et accès à `placedBlocks`. Les champs instanciés utilisent les mêmes interactions et requêtes de collision que le terrain. |
| `window.MinecraftCharacterModel` | `characters/character-model.js` | `build`, `startJump`, `stopJump`, `isAirborne`, `updateJump`, `moveWithCollisions`, armes et animations. |
| `window.MinecraftCharacters` | fichiers `characters/*.js` | Constructeurs Alex, Steve, villageois, poulet, mouton, cochon et vache. |
| `window.MinecraftCharacterCameraControls` | `shared/character-camera-controls.js` | Contrôles configurables par personnage, déplacement et caméras séparées. `setPitch(name, pitch)` règle l’inclinaison POV (bornée à ±90°) et `getAimRay(name)` fournit le rayon de visée central en POV, sinon `null`. Les personnages reçoivent aussi `getActionAim()` pour les actions clavier. L’option `collisionEntities` permet de fournir les entités supplémentaires à tester lors du déplacement ; sans elle, les contrôles utilisent les personnages de `characters`. |
| `window.MinecraftWeapons` | fichiers `weapons/*.js` | Définitions et constructeurs des armes. |
| `window.MinecraftWeaponsInventory` | `weapons/inventory.js` | Branchement des personnages et sélection d’inventaire. |
| `window.MinecraftVegetation` | `vegetation/grass.js` | Preset, texture, matériau et création du champ d’herbe instancié. |
| `window.MinecraftVegetationPreset` | `vegetation/grass-preset.js` | Preset par défaut exportable de l’herbe ; lorsqu’il est nul ou absent, `grass.js` utilise son preset intégré stable. |
| `window.MinecraftWorldDesign` | `world/world-design.js` | `createIsland()` fournit les hauteurs, le lac, les limites circulaires et une surface d’eau instanciée qui s’étend vers les colonnes creusées connectées à la mare. |

Les noms et signatures exposés sont utilisés directement par les pages HTML. Toute modification d’une API publique doit mettre à jour ses appelants et ce tableau.

## Terrain minable et blocs

### Terrain naturel de `index.html`

`index.html` crée une île finie via `MinecraftWorldDesign.createIsland()`, puis appelle `MinecraftBlockWorld.createMineableTerrain(...)` avec des chunks statiques de 24×24 cellules. Tous les chunks qui intersectent le disque de l’île sont créés une fois au démarrage et ne sont pas déplacés ni recyclés lorsque les joueurs avancent. Les chunks vides aux coins sont omis, et le frustum de la caméra écarte les chunks hors champ. La carte a une plaine centrale au niveau 0 pour le village et la maison, un lac avec un lit creusable, des collines et des crêtes vers l’extérieur. Chaque colonne est générée jusqu’à sa hauteur de surface et sa profondeur minimale. La capacité des meshes de terre augmente à la demande. L’eau est limitée à la mare initiale et se propage en surface vers les colonnes excavées assez bas lorsqu’elles sont connectées à celle-ci ; aucun plan d’eau global ne recouvre le dessous du terrain.

L’herbe décorative garde un seul mesh instancié pour le rendu. `index.html` enregistre ses proxies minables avec `registerMineableVegetation`; le proxy référence la position et l’instance de chaque touffe. Lors d’un minage ou d’une explosion, l’instance est masquée sans convertir toutes les touffes en meshes indépendants.

Le terrain ne met pas chaque cube dans `collisionObstacles`. `block-world.js` fournit plutôt des requêtes ciblées :

- `getTerrainFloorHeight(x, z, radius, currentY)` pour la hauteur d’appui ;
- `collidesWithTerrain(x, z, radius, height, feetY)` pour les faces latérales ;
- `updateCenter(x, z)` et `setBounds(bounds)` pour le centre et les limites du terrain. Dans le monde fini actuel, `staticWorld: true` garde les chunks en place après leur génération initiale.

`characters/character-model.js` consulte ces requêtes pendant le saut et les déplacements. Les déplacements horizontaux sont balayés par petits pas sur chaque axe, puis affinés à la limite du contact : un mouvement rapide ne peut donc pas traverser un flanc de bloc et le personnage conserve le glissement le long du mur. Les collisions utilisent le rayon et la hauteur du personnage lorsqu’ils sont définis, avec une tolérance verticale réduite pour ne pas autoriser le passage à travers le haut d’un mur.

### Creusement et mémoire des trous

- Chaque colonne commence avec un bloc d’herbe en surface et des blocs de terre jusqu’au niveau minimal défini par le relief (le lac a un lit plus bas).
- Casser un bloc de terrain marque son voxel `(x,y,z)` comme miné. Cette position exacte ne doit pas être recréée.
- Une couche de soutien 3×3 est recherchée un niveau sous le bloc cassé. Elle est créée uniquement aux positions qui ne contiennent pas déjà un bloc et qui n’ont pas été minées à ce niveau.
- `storedColumnBlocks` mémorise exactement les blocs restants lors du déchargement/rechargement d’un chunk. Une colonne vide doit rester vide.
- La capacité du mesh de terre peut augmenter pendant le creusement.

Ne pas remplacer ce suivi par un simple niveau de surface ou un indicateur « colonne minée » : le premier reboucherait des trous au rechargement ; le second empêcherait de générer les couches plus profondes nécessaires. Préserver la distinction entre coordonnées de voxel minées et blocs qui restent dans la colonne.

### Coordonnées des blocs

Le terrain stocke `block.position` au centre du cube. `spawnBlock(THREE, ..., x, y, z)` reçoit au contraire le niveau de base `y` et place le centre à `y + 0.5`. Pour obtenir le niveau de base d’un mesh, le code utilise `Math.round(block.position.y - 0.5)`. Cette différence est importante pour le minage, le placement, les collisions et les niveaux négatifs.

### Placement, minage, briquet et TNT

`weapons/inventory.js` appelle `MinecraftBlockWorld.triggerAction(character)` pour les actions d’Alex/Steve. `performCharacterAction` route l’action selon l’objet tenu :

- bloc en main → `attemptPlaceBlock` ;
- briquet → `attemptIgniteBlock` ;
- arme ou mains nues → attaque de personnage ou minage.

La pose cherche un vide vertical soutenu dans la colonne devant le joueur, sous puis au niveau/au-dessus du joueur. Si elle n’en trouve pas, elle empile au-dessus du bloc le plus haut. Le niveau d’empilement doit prendre en charge les coordonnées négatives.

Le briquet filtre ses cibles vers TNT et blocs inflammables ; ne pas le faire choisir le sol non inflammable. La TNT utilise les mêmes listes de blocs posés et la mise à jour `MinecraftBlockWorld.update` pour son compte à rebours et sa détonation.

## Personnages, déplacement et caméra

- `character-model.js` gère la physique commune des joueurs : position des pieds, saut, gravité, interactions avec les obstacles et collisions terrain. Une absence de sol est représentée par `null`, ce qui permet aux joueurs et au villageois de tomber dans les trous creusés. Après chaque bloc de terrain retiré, la hauteur de surface de sa colonne est recalculée pour éviter qu’une ancienne hauteur ne remonte instantanément le personnage. `isAirborne(character, obstacles)` indique si les pieds sont au-dessus du sol calculé, ce qui permet au placement de bloc sous soi uniquement pendant un saut.
- `shared/character-camera-controls.js` transmet le déplacement à `moveWithCollisions`. En mode écran partagé (`splitMode`), les caméras passent en vue subjective à la première personne (POV) à hauteur des yeux, avec inclinaison verticale (pitch) et rotation horizontale (yaw). Un appui bref sur E pour Alex ou P pour Steve fait cycler l’inclinaison entre le bas, 45°, 90°, 135° et le haut ; en maintenant E/P puis Z/S pour Alex ou O/L pour Steve, l’inclinaison se règle progressivement vers le haut/bas. Hors POV, E/P conservent leur animation de parole. Le réglage de la souris reste disponible. Le bras POV clone le bras et les attaches d’objets du personnage, conserve leur échelle et leur position relative, et respecte `weaponConfig.armAngle`. Le panneau « Réglage du bras POV » ajuste en direct sa position/orientation par rapport à la caméra et copie les déclarations `basePos` et `baseRot` prêtes à remplacer dans ce fichier. Les armes gardent le repère de poignée de l’inventaire (`grip.rotation.x = Math.PI / 2`) et la rotation de leur définition. Un viseur est centré dans chaque vue ; les actions POV utilisent un rayon issu du centre de la caméra pour sélectionner les blocs et personnages. Le bras affiche l’arme/bloc sélectionné dans le coin inférieur droit, avec balancement à la marche et animation de frappe calée sur `MinecraftWeaponMotion`, adaptée au repère caméra pour que l’arme descende vers le centre de l’image. Pendant le rendu d'une vue, le corps 3D du joueur actif est masqué pour éviter le clipping caméra tandis que l'autre joueur reste visible. Dans `index.html`, `collisionEntities` inclut Alex, Steve, le villageois, les poulets, les moutons, les cochons et les vaches ; les joueurs et les corrections de séparation respectent ces hitboxes.
- Dans `end.html`, `allEntities` regroupe Alex, Steve et l’Enderman. Cette liste est fournie aux contrôles caméra, aux déplacements scriptés/corrections de séparation et à `enderman.update`, pour que joueurs et Enderman se bloquent mutuellement. `moveWithCollisions` ignore automatiquement l’entité qui se déplace. Une action A/I avec une arme rend l’Enderman agressif si le joueur est à portée et lui fait face. Le menu propose « Lancer la rencontre » (prologue de quête) et « Scénario de fin (L'œuf retrouvé) » : lors de la fin, la caméra adopte un cadrage cinématique en vue arrière surélevée derrière Alex et Steve face au dragon et à l’œuf pour afficher ensemble les trois personnages et l’œuf de l’End matérialisé par le geste d’Alex ; le dragon prononce son dialogue de remerciement et d’anniversaire pour Adam, patiente 3 secondes, emporte l’œuf dans les airs puis la caméra se recentre en douceur sur les deux joueurs.
- La page principale utilise les touches Z/Q/S/D ou flèches pour Alex, O/K/L/M pour Steve ; V/N pour sauter, R/U pour sélectionner, A/I pour l’action. En POV, casser et poser un bloc suivent le rayon du viseur ; la pose se fait sur la face visée, à 4 blocs maximum, et échoue si la case adjacente est occupée. Les portées d’attaque sont configurées dans les définitions d’armes : pioche 10, hache 6, épée 4 et mains nues 3 blocs ; l’arbalète vise les personnages jusqu’à 15 blocs. Les armes gardent leur ciblage historique hors POV. L’inventaire est décrit dans `weapons/inventory.js`.
- Les poulets, moutons, cochons et vaches ont leurs propres IA et physique (`characters/chicken.js`, `characters/sheep.js`, `characters/pig.js`, `characters/cow.js`). `index.html` transmet `collisionEntities` au système de combat comme aux contrôles ; les joueurs peuvent ainsi viser et frapper tous ces animaux. Moutons, cochons, vaches et poulets reçoivent les requêtes de sol et de collision du terrain minable, évitent les obstacles et les autres entités, et tombent dans les trous quand aucun sol n’est trouvé. `index.html` crée cinq moutons, cinq cochons et cinq vaches ; leurs couleurs sont configurées au moment de la création.
- Le villageois utilise son propre modèle ; `block-world.js` applique sa gravité et le fait sauter automatiquement pour sortir d’un trou quand le rebord est à portée de saut. Son suivi/relocation est aussi coordonné par `block-world.js`.
- La maison du villageois est suivie bloc par bloc et suit la hauteur locale du terrain. Après incendie ou TNT, si ses blocs inflammables ont tous disparu, `replaceBurnedVillagerHouse` cherche un plateau plat dans la plaine, puis y place la maison et guide le villageois vers la porte. Les positions du villageois sont bornées au disque de l’île, y compris pendant le recul après un coup.
- `end.html` a sa propre animation de chute de 2 secondes et son propre respawn. Les deux mondes utilisent `findNearestGroundPosition` pour rechercher un sol stable près du point de départ, en privilégiant l’altitude initiale, avant de réapparaître.
- `end.html` enregistre ses îles voxels dans `MinecraftBlockWorld.registerMineableInstancedIsland`. Les proxies permettent de miner les instances sans créer un mesh par bloc ; la même API les inclut aux collisions latérales et au calcul du sol. Le mode fini déclenche la chute si le joueur quitte l’île principale ou perd le sol sous ses pieds.
- Dans `index.html`, franchir le bord circulaire de l’île lance une chute de 2 secondes ; Alex et Steve réapparaissent à leurs positions initiales, au centre de la plaine. La chute est suspendue tant que le personnage reste appuyé sur un bloc posé au-delà de la limite, afin de pouvoir prolonger la construction ; quitter ce bloc relance la chute. Les poulets restent contenus dans leur zone de déplacement.

## Rendu et performance

- Terrain : meshes instanciés par chunk et par matériau ; ne pas créer un `Mesh` indépendant pour chaque cube naturel.
- Herbe décorative : panneaux croisés dans un `InstancedMesh` partagé, sans ombres portées.
- Les blocs décoratifs/posés restent des meshes indépendants car ils ont des interactions individuelles (collisions, dégâts, feu, TNT).
- `index.html` limite son rendu principal à environ 30 images par seconde et évite la boucle lorsque le document est masqué.
- Éviter les scans complets de `placedBlocks` dans les boucles de déplacement ou de rendu. Garder les recherches locales pour la physique ; les scans ponctuels d’attaque/placement sont acceptables tant que leur coût reste raisonnable.

## Éditeurs et données persistées

- L’éditeur de blocs enregistre les définitions personnalisées par le registre `MinecraftBlocks` et `localStorage`.
- L’éditeur d’herbe sauvegarde un preset dans `localStorage` via `vegetation/grass.js`.
- L’éditeur d’armes travaille avec les définitions de `MinecraftWeapons` et génère/enregistre les fichiers d’armes selon son flux existant.
- Pour ajouter un bloc : créer sa définition, la faire enregistrer par `MinecraftBlocks.register`, ajouter sa balise `<script>` avant `block-world.js` sur les pages concernées, puis ajouter le choix d’inventaire si le joueur doit pouvoir le sélectionner.

## Vérification

Il n’y a pas de commande de build ou de tests automatisés configurée dans le dépôt à ce jour. Pour une modification JavaScript, vérifier au minimum la syntaxe des fichiers modifiés (`node --check fichier.js`) et `git diff --check`. Le JavaScript inline d’`index.html` doit être extrait avant `node --check`.

Pour les changements de gameplay, faire ensuite une vérification manuelle dans la page concernée. Points utiles : déplacement normal et saut, marche contre une face de bloc, entrée/sortie d’un trou, minage aux niveaux négatifs, pose dans un trou et sur une pile, briquet/TNT, rechargement d’un chunk creusé, plaine/lac/relief, bord de l’île et chute/respawn de 2 secondes. Pour les systèmes partagés, vérifier aussi `end.html`.

## Mise à jour de ce guide

Mettre à jour `PROJECT_GUIDE.md` dans la même modification si un changement :

- ajoute, supprime ou déplace un module ou une page ;
- change l’ordre de chargement des scripts ;
- ajoute ou modifie une API globale ou le flux entre systèmes ;
- change le modèle de coordonnées, de collisions, de terrain, de streaming ou de persistance ;
- change les contrôles, le lancement du projet ou les outils de vérification.

Pour une modification locale sans effet sur l’architecture, ne pas ajouter de journal de changements ici. Garder le guide orienté vers l’état actuel du code, avec des chemins et contrats vérifiables.
