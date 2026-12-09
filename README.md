# SCENARIA

Plateforme d’écriture scénaristique assistée par IA, conçue pour transformer une idée brute en scénario professionnel complet, jusqu’au découpage technique.

**SCENARIA** = _Scénario + IA_.

L’application guide l’auteur depuis un simple draft initial jusqu’à :

- un scénario finalisé,
- une continuité dialoguée complète,
- un découpage technique exploitable en production,
- des assets prêts pour la génération visuelle par IA.

---

# Vision

SCENARIA n’est pas un simple éditeur de texte.

C’est un environnement de développement narratif structuré, où chaque étape du processus scénaristique est assistée, analysée, validée et enrichie par des agents spécialisés en intelligence artificielle.

L’objectif est double :

1. aider l’auteur à écrire mieux, plus vite et avec plus de rigueur ;
2. produire des œuvres immédiatement exploitables en production audiovisuelle et en génération visuelle par IA.

La plateforme est particulièrement optimisée pour :

- les courts-métrages,
- les films indépendants,
- les contenus narratifs générés ou augmentés par IA.

---

# Principe fondamental

L’utilisateur commence avec un simple draft :

- idée,
- synopsis brut,
- note d’intention,
- concept,
- ou simple prémisse.

SCENARIA le transforme progressivement en :

- concept narratif solide,
- architecture dramatique cohérente,
- univers structuré,
- scénario complet,
- plan de tournage détaillé.

---

# Philosophie produit

Chaque étape :

- produit un livrable concret,
- est validée par une IA spécialisée,
- peut être améliorée automatiquement,
- doit atteindre un niveau suffisant avant de débloquer l’étape suivante.

Le passage à l’étape suivante n’est jamais arbitraire : il repose sur une validation qualitative.

---

# Architecture narrative en 17 étapes

## 1. Métadonnées du projet

- titre
- genre
- format
- durée
- langue
- public cible
- tonalité
- intention

## 2. Draft initial

- idée brute
- concept de départ
- matériau source

## 3. Brainstorming

Exploration des possibilités narratives, thématiques, visuelles et émotionnelles.

## 4. Pitch / Logline

Formulation concise de la promesse narrative.

## 5. Structure en trois actes

Architecture globale de l’histoire.

## 6. Structure en 8 beats

Découpage dramatique détaillé en huit moments clés.

## 7. Synopsis

Résumé complet de l’histoire.

## 8. Bible des personnages

Création et approfondissement des personnages.

## 9. Bible des lieux

Définition des espaces narratifs.

## 10. Traitement

Développement de l’histoire en blocs narratifs.

## 11. Séquencier

Découpage détaillé du traitement en séquences.

## 12. Continuité dialoguée

Version scénarisée complète avec dialogues.

## 13. Script Doctoring global

Analyse transversale du scénario.

## 14. Découpage technique

Transformation des séquences en plans.

## 15. Génération d’assets visuels

- personnages multi-angles
- décors
- accessoires
- références visuelles

## 16. Prévisualisation IA

Préparation pour storyboards et génération d’images.

## 17. Export production

Livrables finaux pour écriture, tournage et production.

---

# La Primitive : unité fondamentale de SCENARIA

Toute l’application repose sur un concept central : la **Primitive**.

Une primitive est une unité narrative modulaire composée de :

- un titre,
- un contenu structuré.

## Structure

```ts
interface Primitive {
  id: string;
  title: string;
  content: string;
  type: PrimitiveType;
  status: "draft" | "review" | "validated";
  metadata?: Record<string, any>;
}
```

---

# Développement

## Prérequis

- Node.js 22
- Java 21+ (uniquement pour les tests des règles Firestore)

## Variables d’environnement

À définir dans un fichier `.env.local` en local, et dans les réglages du projet Vercel en production (voir `.env.example`) :

| Variable | Côté | Rôle |
|---|---|---|
| `GEMINI_API_KEY` | serveur uniquement | Clé de l’API Gemini. **Ne jamais la préfixer par `NEXT_PUBLIC_`** : elle serait envoyée au navigateur. |
| `NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME` | navigateur | Nom du compte Cloudinary. |
| `NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET` | navigateur | Preset d’upload non signé Cloudinary. |

La configuration Firebase du client est dans `firebase-applet-config.json` (ces valeurs sont publiques par nature ; l’accès aux données est protégé par `firestore.rules`).

## Commandes

```bash
npm install
npm run dev          # serveur de développement
npm run build        # build de production
npm run lint         # ESLint
npm test             # tests unitaires (Vitest)
npm run test:rules   # tests des règles Firestore dans l’émulateur (npx firebase-tools)
```

Pour travailler sans toucher la base de production, lancer les émulateurs Auth et Firestore dans un terminal (`npm run emulators`, qui demande la CLI Firebase : `npx firebase-tools`) puis l’app dans un autre avec `npm run dev:emulators`.

## Sécurité

- **API IA** (`/api/genkit/[flowName]`) : chaque requête doit porter le jeton Firebase de l’utilisateur connecté (`Authorization: Bearer <ID token>`), vérifié côté serveur. Les requêtes sont limitées par utilisateur (30/min pour le texte, 10/min pour les images, par instance), la taille du corps est plafonnée à 2 Mo, seuls les modèles Gemini listés dans `src/lib/genkit.ts` sont acceptés, et les images transmises à Gemini doivent être des images en ligne (`data:`) ou des fichiers du compte Cloudinary de l’app.
- **Firestore** : un projet et toutes ses sous-collections ne sont accessibles qu’à son propriétaire (`ownerId`) et à ses collaborateurs (`collaborators`). Seul le propriétaire peut changer ces deux champs.

## Déployer les règles Firestore

Les règles ne sont pas déployées par Vercel. Après chaque modification de `firestore.rules` :

```bash
npx firebase-tools login
npx firebase-tools deploy --only firestore:rules
```

(`firebase.json` cible déjà la base nommée du projet.)
