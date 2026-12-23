# SCENARIA

Studio d’écriture de scénario assisté par IA (_Scénario + IA_). SCENARIA accompagne un auteur de l’idée brute jusqu’au découpage technique d’un court ou d’un long métrage. L’application est une PWA installable, en français et en anglais, pensée d’abord pour le mobile.

## Ce que fait l’application

1. **Découverte.** L’auteur décrit son idée dans une conversation avec l’IA. Quand l’histoire est assez précise, l’IA en extrait le titre, le format, la logline et le synopsis, et le projet est créé.
2. **Six étapes**, chacune avec son livrable :

   | Étape | Livrable |
   |---|---|
   | Brief du projet | métadonnées, logline, synopsis : la référence de l’histoire |
   | Story Bible | personnages et lieux |
   | Traitement | l’histoire racontée en prose |
   | Séquencier | le découpage scène par scène |
   | Continuité dialoguée | le premier jet complet, dialogues et actions |
   | Découpage technique | la liste des plans et les besoins de tournage |

   Le contenu de chaque étape est fait de **primitives** : des blocs titre + contenu (un personnage, un lieu, une séquence, un plan…), générés par l’agent de l’étape puis modifiables à la main. Chaque étape reçoit une analyse de l’IA (points faibles, recommandations, score) et doit être validée pour débloquer la suivante.
3. **Script Doctor.** Un assistant conversationnel qui lit tout le projet et peut agir dessus avec des outils : modifier, ajouter ou supprimer des primitives, restructurer une étape, lancer une génération, naviguer dans l’interface, exporter le projet (Markdown, JSON ou texte), annuler sa dernière action. Il peut demander une confirmation avant une action destructive.
4. **Autour :** dictée vocale et lecture à voix haute (API Web Speech du navigateur), portraits de personnages générés par l’IA (optionnel, voir `GEMINI_IMAGE_GENERATION`) et stockés sur Cloudinary.

## Stack

- **Next.js 16** (App Router) utilisé comme une application monopage : l’interface est rendue côté client, et le serveur n’expose qu’une route API, `/api/genkit/[flowName]`.
- **React 19**, **TypeScript 6**, **Tailwind CSS 4**, **motion**, **TipTap 3** (éditeur), **i18next** (fr/en).
- **Redux Toolkit 2** et **RTK Query** pour l’état et l’accès aux données.
- **Firebase 13** : Auth (connexion Google) et Firestore (un document par projet, une sous-collection par type de contenu), protégés par `firestore.rules`.
- **Genkit 1.45** avec le plugin Google GenAI (**Gemini**), exécuté uniquement côté serveur.
- **Cloudinary** pour les images (upload non signé depuis le navigateur).
- **Vercel** pour l’hébergement ; Vitest, ESLint et knip pour la qualité.

### Organisation du code

| Dossier | Rôle |
|---|---|
| `src/app/` | point d’entrée Next.js (layout, page, providers) et la route API `api/genkit/[flowName]` |
| `src/components/` | interface (écrans, étapes, Script Doctor, réglages, composants `ui/`) |
| `src/lib/genkit.ts`, `src/lib/server/` | configuration Genkit et modèles Gemini, authentification et garde-fous de la route API (serveur uniquement) |
| `src/services/ai/` | appels IA côté client (erreurs `AiError`), flows Genkit et prompts |
| `src/agents/` | un agent par étape, qui construit la demande et met en forme la réponse |
| `src/services/script-doctor/` | les outils du Script Doctor |
| `src/store/`, `src/services/firebase/` | store Redux et accès Firestore (RTK Query) |
| `src/locales/` | textes de l’interface (fr, en) |
| `tests/firestore-rules/` | tests des règles Firestore dans l’émulateur |
| `src/shared/` | code commun au site et à l’app mobile (TypeScript pur : types de l’API, appel IA résilient, questionnaire, Docteur) |
| `mobile/` | l’application iPhone et Android (Expo), voir [`mobile/README.md`](mobile/README.md) |

Le fonctionnement de la couche IA (flows, modèles, quotas, erreurs) est décrit dans [`docs/AI.md`](docs/AI.md).

## Installation

Prérequis :

- **Node.js 24** (voir `.nvmrc` ; Node 22 fonctionne aussi, avec des avertissements `EBADENGINE` de Firebase) ;
- **Java 21** ou plus, uniquement pour l’émulateur Firestore (tests des règles et `npm run emulators`).

```bash
npm ci
cp .env.example .env.local   # puis renseigner les valeurs
npm run dev                  # http://localhost:3000
```

### Variables d’environnement

À définir dans `.env.local` en local et dans les réglages du projet Vercel (Production et Preview). Voir `.env.example`.

| Variable | Côté | Rôle |
|---|---|---|
| `GEMINI_API_KEY` | serveur | Clé de l’API Gemini. Obligatoire pour toutes les fonctions IA. **Ne jamais la préfixer par `NEXT_PUBLIC_`** : elle serait envoyée au navigateur. Le plugin accepte aussi `GOOGLE_API_KEY` ou `GOOGLE_GENAI_API_KEY`. |
| `GEMINI_PRIMARY_MODEL` | serveur | Facultatif. Modèle principal (par défaut `gemini-4-hydrogen`, gratuit). Permet de changer de modèle sans modifier le code. |
| `GEMINI_IMAGE_GENERATION` | serveur | Facultatif. `enabled` active la génération d’images, qui demande un compte Gemini avec facturation. Désactivée par défaut. |
| `NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME` | navigateur | Nom du compte Cloudinary. Seules les images de ce compte sont acceptées par l’API. |
| `NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET` | navigateur | Preset d’upload non signé (à restreindre dans la console Cloudinary : dossier, formats, taille). |
| `NEXT_PUBLIC_FIREBASE_EMULATORS` | navigateur | `true` pour utiliser les émulateurs locaux. Posée par `npm run dev:emulators`. |

**Transition :** l’ancienne variable `NEXT_PUBLIC_GEMINI_API_KEY` est encore lue côté serveur, avec un avertissement dans les logs, tant qu’elle n’a pas été renommée en `GEMINI_API_KEY` sur Vercel. Ce repli sera supprimé : faites le renommage.

La configuration Firebase du client est dans `firebase-applet-config.json`. Ces valeurs sont publiques par nature ; l’accès aux données est protégé par `firestore.rules`. Pensez à restreindre la clé web par référent HTTP dans la console Google Cloud.

### Travailler avec les émulateurs Firebase

Pour ne pas toucher la base de production, lancez les émulateurs Auth et Firestore dans un terminal, puis l’application dans un autre :

```bash
npm run emulators       # Auth sur 127.0.0.1:9099, Firestore sur 127.0.0.1:8080
npm run dev:emulators   # l’application, branchée sur les émulateurs
```

Les données des émulateurs sont perdues à l’arrêt. Les fonctions IA appellent toujours la vraie API Gemini (`GEMINI_API_KEY` reste nécessaire).

## Scripts

| Commande | Effet |
|---|---|
| `npm run dev` | serveur de développement |
| `npm run dev:emulators` | serveur de développement branché sur les émulateurs Firebase |
| `npm run build` / `npm start` | build de production / serveur de production |
| `npm run typecheck` | génère les types Next.js (`next typegen`) puis lance `tsc --noEmit` |
| `npm run lint` | ESLint (règles Next.js et règles TypeScript typées) |
| `npm test` | tests unitaires (Vitest, environnement Node) |
| `npm run test:coverage` | tests unitaires avec couverture (`coverage/`) |
| `npm run test:rules` | tests des règles Firestore dans l’émulateur (Java requis) |
| `npm run emulators` | émulateurs Auth et Firestore |
| `npm run knip` | fichiers, exports et dépendances inutilisés |
| `npm run check` | typecheck, lint, tests et build : à lancer avant de pousser |

## Tests et intégration continue

- Les tests unitaires sont à côté du code, dans des dossiers `__tests__` (`src/**/*.test.ts`). Ils ne font aucun appel réseau : pas besoin de clé Gemini.
- Les tests des règles Firestore (`tests/firestore-rules/`) tournent dans l’émulateur, lancé par `npm run test:rules`.
- La CI GitHub Actions (`.github/workflows/ci.yml`) lance sur chaque pull request et sur `main` : typecheck, lint, tests unitaires, knip et build, et dans un second job les tests des règles dans l’émulateur. Le build n’a besoin d’aucun secret.

## Sécurité

- **Route IA** (`/api/genkit/[flowName]`) : chaque requête porte le jeton Firebase de l’utilisateur connecté (`Authorization: Bearer <ID token>`), vérifié côté serveur. Les requêtes sont limitées par utilisateur, la taille du corps est plafonnée, les entrées sont validées par les schémas des flows, et les images transmises à Gemini doivent être en ligne (`data:`) ou venir du compte Cloudinary de l’application.
- **Schémas :** Genkit 1.x valide les entrées avec sa propre copie de zod 3. Le code importe donc `z` depuis `genkit`, jamais depuis `zod` (ESLint l’interdit) : un zod 4 importé directement désactiverait la validation sans erreur.
- **Frontière client/serveur :** une règle ESLint interdit au code client d’importer `genkit`, `@/lib/genkit`, `@/lib/server/*` ou les flows.
- **Firestore :** un projet et ses sous-collections ne sont accessibles qu’à son propriétaire (`ownerId`) et à ses collaborateurs (`collaborators`). Seul le propriétaire peut modifier ces deux champs.
- **En-têtes HTTP** (`next.config.ts`) : HSTS, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy` (micro autorisé pour la dictée), interdiction d’intégrer l’app dans une iframe, et une Content Security Policy en mode _Report-Only_ : les violations s’affichent dans la console du navigateur sans rien bloquer. Elle passera en mode bloquant une fois la console propre.

## Déploiement

### Application (Vercel)

Vercel détecte Next.js tout seul : aucun `vercel.json` n’est nécessaire. La version de Node vient du champ `engines` de `package.json` (`>=22`) : Vercel prend la plus récente qu’il propose (Node 24).

1. Importer le dépôt dans Vercel.
2. Renseigner les variables d’environnement ci-dessus (au minimum `GEMINI_API_KEY` et les deux variables Cloudinary).
3. Chaque push sur `main` déploie en production ; chaque pull request a son déploiement de prévisualisation.

Le domaine de l’application doit figurer dans les **domaines autorisés** de Firebase Auth (console Firebase, Authentication, Paramètres), sinon la connexion Google échoue.

### Règles et index Firestore

Ils ne sont pas déployés par Vercel : le workflow GitHub **Deploy Firestore rules** (`.github/workflows/deploy-firestore.yml`) les teste dans l’émulateur puis les publie à chaque modification fusionnée dans `main`, et tient à jour la politique TTL qui efface les vieilles réponses de l’IA (`aiJobs.expiresAt`). Il peut aussi être lancé à la main (onglet Actions, « Run workflow »).

Mise en place, une seule fois :

1. Console Google Cloud, projet `gen-lang-client-0147694502`, **IAM et administration → Comptes de service → Créer un compte de service** (par exemple `github-firestore-deploy`), avec les rôles **Administrateur Firebase** et **Consommateur Service Usage**.
2. Sur ce compte : **Clés → Ajouter une clé → Créer une clé → JSON**. Un fichier est téléchargé.
3. GitHub, dépôt : **Settings → Secrets and variables → Actions → New repository secret**, nom `FIREBASE_SERVICE_ACCOUNT`, valeur : tout le contenu du fichier. Supprimez ensuite le fichier de votre ordinateur.

Sans ce secret, le workflow le signale et s’arrête sans erreur. À la main, depuis un poste : `npx firebase login` puis `npx firebase deploy --only firestore`.

Les réponses de l’IA sont aussi enregistrées dans `users/{uid}/aiJobs` pour survivre à une coupure (voir `docs/AI.md`, « Network resilience ») ; la politique TTL posée par le workflow supprime celles qui ne sont jamais relues.

`firebase.json` cible la base Firestore nommée du projet, et `.firebaserc` le projet Firebase par défaut. `firebase-tools` est une dépendance de développement : `npx firebase` utilise la version du projet.

## Documentation

- [`docs/AI.md`](docs/AI.md) : la couche IA (flows Genkit, modèles Gemini et quotas gratuits, erreurs).
- [`docs/PROFESSIONAL_SHORT_FILM_BLUEPRINT.md`](docs/PROFESSIONAL_SHORT_FILM_BLUEPRINT.md) : le référentiel d’écriture de court métrage dont s’inspirent les prompts.
