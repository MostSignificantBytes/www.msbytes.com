# www.msbytes.com

Site Web institutionnel de **Most Significant Bytes (MSB SAS)** : présentation de la société, de ses activités et de son histoire, blog et formulaire de contact.

- Site statique généré par **Astro 7** (pages HTML, très peu de JavaScript), styles en **CSS natif**, sans framework (variables de la charte MSB, styles rangés par composant).
- Bilingue : français à la racine (`/`), anglais sous `/en/`.
- Contenus en Markdown dans `src/content/{fr,en}/`, médias dans `src/assets/img/` (optimisés au build).
- Hébergement **Netlify** : production sur `master`, recette sur `recette`, aperçus des pull requests.
- Back-office **Sveltia CMS** sous `/admin/` : connexion par compte GitHub, chaque modification est un brouillon (pull request) publié par l'administrateur.

La documentation complète (spécifications, installation, exploitation, mise en production, recette) est tenue dans le projet « Site web MSB » (dossier `documentation/`, références MSB-WEB-xxx).

## Prérequis

| Outil | Version |
|---|---|
| Node.js | 26.x LTS (`nvm install 26 && nvm use 26`), supporté jusqu'au 30/04/2029 |
| npm | fourni avec Node 26 |
| Git | 2.x |

## Installation

```bash
git clone https://github.com/MostSignificantBytes/www.msbytes.com.git
cd www.msbytes.com
npm ci
```

Toujours installer avec `npm ci` (versions exactes de `package-lock.json`). La version de Sveltia CMS est figée dans `package.json` : la changer est une évolution à recetter.

### Formulaire de contact en local (facultatif)

Le widget reCAPTCHA lit la clé de site au build dans `SITE_RECAPTCHA_KEY`, la variable que Netlify Forms utilise aussi pour vérifier le captcha. Pour l'afficher en local, créer un fichier `.env` (jamais versionné) :

```
SITE_RECAPTCHA_KEY=<clé de site reCAPTCHA v2>
```

et ajouter `localhost` aux domaines de la clé. L'envoi réel ne fonctionne que sur Netlify.

## Commandes

| Commande | Usage |
|---|---|
| `npm run dev` | Serveur de développement : http://localhost:4321 (FR), /en/ (EN) |
| `npm run build` | Génération de production dans `dist/` (puis `scripts/postbuild.mjs` : sitemap.xml, médias sous /img/, back-office) |
| `npm run preview` | Sert `dist/` : http://localhost:4321 |
| `npm run format` | Formatage du code avec Prettier |
| `npm test` | Après un build : contrôle des fichiers de `dist/` puis tests d'accessibilité, de navigation et du formulaire (Chromium : `npx playwright install chromium` la première fois) |
| `node tests/mesures-pdf.mjs [dist] [sortie]` | Après un build : poids chargé au clic, temps de génération des fiches PDF (ordinateur et téléphone simulé), PDF produits ; résultats dans `mesures-pdf/` |
| `npm run test:visual -- <dist-avant> <dist-après>` | Compare au pixel les pages de deux builds (375, 800, 1 280 px) ; rapport et captures dans `rapport-visuel/` |

Vérification locale avant chaque push : `npm run build && npm run preview`. En cas de résultat incohérent après un changement de configuration Markdown, supprimer le cache `.astro/` et `node_modules/.astro/`.

## Organisation du dépôt

| Chemin | Rôle |
|---|---|
| `astro.config.mjs` | Configuration : site statique, langues, sitemap, rendu Markdown (remark) |
| `src/content.config.js` | Collection des contenus et schéma vérifié au build (templateKey, language…) |
| `src/content/{fr,en}/` | Contenus Markdown (un dossier par langue, mêmes noms de fichiers) |
| `src/pages/[...path].astro` | Génération de toutes les pages (adresse calculée par slugHandler) et des pages de tag ; `404.astro` : page d'erreur |
| `src/layouts/Layout.astro` | En-tête HTML (titre, canonical, hreflang, OpenGraph), navigation, pied de page |
| `src/templates/` | Gabarits de page (un par `templateKey`) |
| `src/components/` | Composants (navigation, pied de page, bandeau, images, liste des articles…) |
| `src/styles/` | Styles communs : `tokens.css` (couleurs, police, rayons), `base.css` (typographie, contenus `.prose`, boutons), `layout.css` (conteneur, sections, grille `.cols` / `.col-…`) ; chaque composant `.astro` porte ses propres styles |
| `src/utils/` | Langues (`languages.mjs`), chemins (`slugHandler.js`), extrait et médias Markdown (`remark.mjs`), libellés, fonctions communes |
| `src/data/navbar.js` | Menus FR / EN et lien des mentions légales |
| `src/data/catalogue/` | Catalogue du matériel : un fichier JSON par modèle (identité, listes au choix, options, sections), source unique des pages Catalogue et Configurateur et des fiches PDF ; schéma et règles commerciales vérifiés au build (`src/content.config.js`) |
| `src/utils/catalogue.js` | Fonctions du catalogue, communes au build et au navigateur : fiche générale, fiche d'une configuration, adresse et code de configuration, règles commerciales, espaces insécables |
| `src/scripts/fiche-pdf.js` | Fiches techniques PDF générées dans le navigateur avec pdfmake, chargé au clic seulement (essai) ; polices Liberation Sans et logo dans `public/pdf/` |
| `src/assets/` | Médias des contenus (`img/`), logos et icônes |
| `public/` | Fichiers publiés tels quels : back-office (`admin/`), icônes (`img/`), manifeste, robots.txt, service worker de remplacement, vérification Google |
| `scripts/postbuild.mjs` | Étapes après le build |
| `scripts/check-dist.mjs` | Contrôle des pages produites : langue, titre, un seul h1, canonical, liens internes, sitemap, back-office |
| `tests/` | Tests Playwright (`site.spec.mjs` : accessibilité axe WCAG 2.1 AA, navigation, formulaire ; `catalogue.spec.mjs` : Catalogue, Configurateur, PDF), comparaison visuelle (`visual.mjs`), serveur statique de test (`serve.mjs`) |
| `.github/` | Vérifications automatiques des pull requests (`workflows/tests.yml`), Dependabot |
| `netlify.toml` | Build et en-têtes HTTP Netlify |

## Déploiement (Netlify)

- Build : `npm run build`, dossier publié `dist`, Node 26 (`netlify.toml`).
- Variables d'environnement (console Netlify) : `SITE_RECAPTCHA_KEY` (clé de site, portée Builds et Runtime : lue au build par le formulaire et par Netlify Forms), `SITE_RECAPTCHA_SECRET` (secrète, portée Runtime).
- Circuit : branche de travail → pull request vers `recette` (aperçu Netlify) → recette → fusion sur `master` (production).
- Vérifications GitHub à chaque pull request vers `recette` ou `master` : « Construction, accessibilité et navigation » (bloquante) et « Comparaison visuelle » (informative : résumé dans l'onglet Checks, captures en artefact).
- Formulaire : Netlify Forms (formulaire `contact`), notifications par e-mail paramétrées dans la console Netlify.

## Back-office (Sveltia CMS)

- Adresse : https://www.msbytes.com/admin/ (recette : `https://recette--<site>.netlify.app/admin/`).
- Connexion « Se connecter avec GitHub » : le compte doit avoir un accès en écriture au dépôt. Authentification par le fournisseur OAuth GitHub de Netlify (application OAuth GitHub dont l'URL de rappel est `https://api.netlify.com/auth/done`, déclarée dans Netlify > Project configuration > Access & security > OAuth).
- Circuit de validation (`publish_mode: editorial_workflow`) : un brouillon crée une branche `cms/…` et une pull request avec son aperçu Netlify ; l'administrateur publie depuis le back-office.
- Branche visée : `master` en production ; `recette` lorsque le back-office est ouvert depuis l'adresse de recette (voir `public/admin/init.js`).
- Articles : le nom du fichier est `AAAA-MM-JJ-<identifiant>.md` ; l'adresse de l'article en est déduite (`/blog/AAAA-MM-JJ-<identifiant>/`). Utiliser le même identifiant et la même date pour les versions française et anglaise.
- Accès : tout compte GitHub ayant le droit d'écriture (rôle « Write ») sur le dépôt peut se connecter. Ajouter ou retirer un rédacteur dans GitHub > dépôt > Settings > Collaborators and teams.
- Publication : la branche `master` est protégée par une règle GitHub (Settings > Rules > Rulesets, « Protection de master ») : fusion uniquement par pull request approuvée, suppression et réécriture d'historique interdites. Les administrateurs du dépôt peuvent passer outre (publication depuis le back-office, push direct des contenus). Un rédacteur peut préparer et soumettre un brouillon (« Ready ») mais pas le publier : l'administrateur publie depuis le back-office.
- Coût : chaque publication déclenche un déploiement de production Netlify (15 crédits sur les 300 crédits mensuels de l'offre gratuite) ; les brouillons (aperçus) et la branche `recette` ne consomment pas de crédits de déploiement. Regrouper les modifications avant de publier.
- Médias : téléversés dans `src/assets/img/` et notés `/img/<fichier>` dans les contenus ; les pages utilisent des versions optimisées (WebP, tailles adaptées).
- Script : `sveltia-cms.js` et ses modules (`chunks/`) sont copiés depuis le paquet npm `@sveltia/cms` au build (`scripts/postbuild.mjs`), avec la traduction française de l'interface et les polices (paquets `@fontsource…`, mêmes versions que celles attendues par Sveltia CMS) : le back-office ne charge aucune ressource depuis un CDN. Le build échoue si une mise à jour de Sveltia CMS change ces adresses : aligner alors les versions des paquets de polices.
- Test en local sans authentification : `npm run build && npm run preview`, ouvrir http://localhost:4321/admin/ dans Chrome ou Edge et choisir « Travailler avec un dépôt local », puis sélectionner le dossier du dépôt (les modifications sont écrites directement dans les fichiers locaux, sans circuit de validation).

## Licence

MIT – © Most Significant Bytes (MSB SAS)
