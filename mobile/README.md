# Scenaria — application mobile

Application native iPhone et Android de Scenaria, construite avec **Expo SDK 58**
(React Native 0.88, React 19), **Expo Router** et **Expo UI** (vrais composants
SwiftUI sur iPhone et Jetpack Compose sur Android). Elle partage le compte, les
projets et le serveur IA du site.

## Ce que fait l’app

L’interface s’inspire de l’app ChatGPT : un menu latéral avec « Nouvelle idée »
et les projets, la conversation au centre, le champ de saisie en bas.

- **Connexion** : Google, et Apple sur iPhone (obligatoire pour l’App Store dès qu’on propose Google).
- **Nouvelle idée** : la conversation de découverte, avec le questionnaire en feuille native
  (une question à la fois, propositions, réponse libre), puis la fiche, corrigée ligne par
  ligne, et « Créer le projet ».
- **Projet** : la logline, les six étapes à lire, et le **Docteur Scénario** (questions,
  questionnaire, modifications des éléments et de la fiche : il montre chaque changement et
  attend « Appliquer »). On renomme ou supprime un projet depuis sa page (« … ») ou par un
  appui long dans le menu.
- **Réglages** : langue (français, anglais ou celle du téléphone), déconnexion,
  **suppression du compte** (exigée par Apple) qui efface aussi les projets possédés.

Restent sur le site pour l’instant : la génération des étapes, la validation d’une
étape, l’édition riche, les images, l’export. Le Docteur le dit quand on le lui demande.

## Hors ligne et coupures

- Firebase natif garde une copie des projets sur le téléphone : l’app s’ouvre et affiche
  les projets sans réseau, et les modifications partent au retour de la connexion.
- Les appels à l’IA passent par le module commun `../src/shared/flowCaller.ts`, le même
  que le site : hors ligne, le message attend le réseau ; si l’app passe en arrière-plan
  ou si la connexion coupe, le serveur termine la réponse et l’app la récupère au retour
  (voir `docs/AI.md`, « Network resilience »).
- La conversation de découverte et celle du Docteur sont gardées sur le téléphone
  (SQLite), avec la réponse ou l’accord en attente : on quitte l’écran ou l’app, puis on
  reprend où l’on en était. Elles sont effacées à la déconnexion et à la suppression du compte.

## Code partagé avec le site

`../src/shared/` (TypeScript pur, sans dépendance) : types de l’API, erreurs IA, appel
résilient au serveur, boucle du Docteur, questionnaire, conversation de découverte,
création de projet. Metro le surveille (`metro.config.js`), TypeScript le compile
(`tsconfig.json`, alias `@shared/*`). Une règle ESLint du site interdit à ce dossier
d’importer autre chose que ses propres fichiers, et un test du site vérifie que ses
types restent identiques aux contrats du serveur.

## Développer

```bash
cd mobile
npm install
npm run lint && npm test && npm run typecheck   # vérifications (parcours compris, sur les vrais écrans)
npm run bundle:check                            # compile les bundles iOS et Android
```

Firebase, Google Sign-In et Apple Sign-In sont du code natif : l’app ne tourne pas dans
Expo Go. On utilise un **build de développement** (une fois), puis `npx expo start`.
Les dossiers `ios/` et `android/` sont générés à partir de `app.config.ts` : ne pas les
modifier à la main.

## Mise en place (une fois, hors code)

1. **Firebase** (projet `gen-lang-client-0147694502`) : ajouter une app **iOS**
   (bundle `app.scenaria.mobile`) et une app **Android** (package `app.scenaria.mobile`,
   avec les empreintes SHA-1/SHA-256 de signature données par EAS). Télécharger
   `GoogleService-Info.plist` et `google-services.json`.
   - En local : les poser dans `mobile/firebase/` (non versionnés).
   - Pour les builds EAS : les ajouter comme variables de type fichier
     `GOOGLE_SERVICES_PLIST` et `GOOGLE_SERVICES_JSON` (`npx eas-cli@latest env:create`).
2. **Connexion Google** : dans Firebase, Authentication, Google, copier l’ID client
   « Web » et le mettre dans la variable `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` (EAS).
3. **Connexion Apple** : activer le fournisseur Apple dans Firebase Authentication
   (compte Apple Developer requis).
4. **Expo (EAS)** : créer un compte, puis `npx eas-cli@latest init` dans `mobile/`
   (lie le projet), et `npx eas-cli@latest build --profile development` pour le
   premier build de développement.
5. **Stores** : `npx eas-cli@latest build --profile production` puis
   `npx eas-cli@latest submit` (compte Apple Developer et compte Google Play).

Le serveur IA appelé est `https://scenaria-liard.vercel.app` (variable
`EXPO_PUBLIC_API_URL`, voir `eas.json`).

## Organisation

| Dossier | Rôle |
|---|---|
| `src/app/` | écrans (Expo Router) : connexion, menu des projets, nouvelle idée, projet, étape, Docteur, réglages |
| `src/components/` | bouton, listes, feuilles, icônes natives, Markdown, conversation, questionnaire |
| `src/features/` | découverte, projets (menu, Firestore), Docteur (contexte, outils, conversation, changements à approuver) |
| `src/lib/` | Firebase, connexion, appels IA, réseau, langue, stockage, thème, vibration |
| `src/locales/` | textes français et anglais |
| `src/__tests__/` | les parcours, testés sur les vrais écrans |
