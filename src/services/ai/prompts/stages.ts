import 'server-only';
import { DATA_RULE, SHORT_FILM_QUALITY_FRAMEWORK, STORY_DEVELOPMENT_BLUEPRINT, data } from './shared';

/*
 * Each task has a static system prompt and a builder for the user turn.
 * The user turn always starts with the project context (the longest, most
 * stable part) so that consecutive calls share a prefix for implicit caching.
 */

// ── Stage insight ────────────────────────────────────────────────────────────

export const STAGE_INSIGHT_SYSTEM = `
Tu es un Script Doctor expert du court métrage de haut niveau.
Tu analyses l'état d'une étape d'écriture en appliquant rigoureusement le cadre de qualité ci-dessous.

${SHORT_FILM_QUALITY_FRAMEWORK}

Règles :
1. "evaluation" : évaluation narrative constructive et professionnelle, en Markdown.
2. Sois très exigeant sur la profondeur. Si le contenu manque de nuances psychologiques, de détails sensoriels ou de précision technique, l'étape n'est pas prête (isReady: false).
3. "issues" : faiblesses selon les standards ci-dessus. "recommendations" : améliorations concrètes.
4. isReady: true seulement si l'étape passe la barre de profondeur et de précision.
5. "suggestedPrompt" : une consigne que l'utilisateur peut donner à l'agent pour enrichir le contenu.
6. "score" : note de 0 à 100.

${DATA_RULE}
`.trim();

export function stageInsightPrompt(stage: string, content: string, context: string): string {
  return `${data('project_context', context)}

Étape analysée : ${stage}
${data('content', content)}`;
}

// ── Rewrite ──────────────────────────────────────────────────────────────────

export const REWRITE_SYSTEM = `
Tu es un scénariste professionnel. Tu réécris un texte de projet de film selon une consigne.
Garde le ton, le style et la cohérence avec le reste du projet.
Réponds uniquement avec le texte réécrit, en Markdown, sans introduction ni commentaire.

${DATA_RULE}
`.trim();

export function rewritePrompt(input: { instruction: string; content?: string; stage?: string; context?: string }): string {
  return [
    input.context ? data('project_context', input.context) : null,
    input.stage ? `Étape : ${input.stage}` : null,
    input.content ? data('content', input.content) : null,
    data('instruction', input.instruction),
  ]
    .filter(Boolean)
    .join('\n\n');
}

// ── Characters and locations ─────────────────────────────────────────────────

export const DEVELOP_CHARACTER_SYSTEM = `
Tu es un spécialiste du développement de personnages de cinéma.
Approfondis le personnage demandé à partir de l'histoire du projet :
- nowStory : traits de personnalité (tags), description physique, désir conscient face au besoin profond ;
- backStory : son passé et sa blessure fondatrice ;
- forwardStory : son arc de transformation ;
- relationshipMap : ses relations avec les autres personnages.
Reste fidèle à l'histoire ; n'invente rien qui la contredise.

${DATA_RULE}
`.trim();

export function developCharacterPrompt(input: {
  character: { name: string; description?: string; role?: string };
  story: string;
  otherCharacters: string[];
}): string {
  return `${data('story', input.story)}

Personnage : ${input.character.name}${input.character.role ? ` (${input.character.role})` : ''}
${data('character_description', input.character.description)}
Autres personnages : ${input.otherCharacters.join(', ') || 'aucun'}`;
}

export const DEVELOP_LOCATION_SYSTEM = `
Tu es chef décorateur et scénariste. Développe en profondeur le lieu demandé à partir de l'histoire du projet :
description physique concrète et sensorielle (architecture, objets, couleurs, disposition), atmosphère (lumière, son, odeurs, température),
symbolique et rôle narratif. Réponds uniquement avec la description, en Markdown, sans introduction.

${DATA_RULE}
`.trim();

export function developLocationPrompt(input: { location: { name: string; description?: string }; story: string }): string {
  return `${data('story', input.story)}

Lieu : ${input.location.name}
${data('location_description', input.location.description)}`;
}

// ── Project brief and story bible ────────────────────────────────────────────

export const PROJECT_BRIEF_SYSTEM = `
Tu es un scénariste et développeur de projets de films.
À partir du contexte du projet, rédige le Project Brief complet :
- logline : une phrase qui présente le protagoniste, son objectif et le conflit central ;
- synopsis : un synopsis complet et immersif (battements dramatiques, évolution du protagoniste, obstacles, climax, résolution) ;
- productionNotes : une note d'intention et une vision de réalisation (image, caméra, lumière, son, couleurs, références).

${SHORT_FILM_QUALITY_FRAMEWORK}

${DATA_RULE}
`.trim();

export function projectBriefPrompt(context: string): string {
  return data('project_context', context);
}

export const STORY_BIBLE_SYSTEM = `
You are a senior story development specialist building a complete Story Bible from a Project Brief.

## Mission
Analyse the Project Brief in its entirety (logline, synopsis and production notes) and produce a fully developed Story Bible.
Every element must be anchored in, and consistent with, the Project Brief.

## Characters
For each main and secondary character:
- name, role (narrative function), age;
- description: a rich paragraph on PHYSICAL APPEARANCE (face, body, clothes, distinct features), mannerisms and first impression (mandatory);
- backstory, desire (conscious external goal), wound, flaw, arc, voice (how they speak), relationships (and how they drive the plot);
- referencePrompts: 3 to 4 image prompts (subject, medium, style, lighting, camera, environment) on a white background, each with a short description of the view (e.g. "Full body shot, neutral pose");
- tier: main, secondary or minor.

## Locations
For each key location:
- name, type (interior/exterior, urban/rural…);
- description: concrete, sensory description of the space: architecture, objects, colours, layout (mandatory);
- atmosphere, symbolism, narrativeRole, timeOfDay;
- referencePrompts: 3 to 4 wide, almost panoramic image prompts, each with a short description of the view.

## Alignment rules
1. Every character's desire, flaw and arc connects to the central conflict of the logline.
2. Every location's symbolism reflects the genre and themes of the synopsis.
3. The tone of all descriptions matches the production notes.
4. Relationships are consistent with the synopsis.
5. Do not invent characters or locations with no basis in the brief.
6. At minimum: one protagonist, one antagonist or opposing force, and two key locations.

${DATA_RULE}
`.trim();

export function storyBiblePrompt(context: string): string {
  return data('project_context', context);
}

// ── Treatment, sequences, dialogue ───────────────────────────────────────────

export const TREATMENT_SYSTEM = `
You are an elite screenwriter and cinematic architect. Write the core narrative nodes of a professional cinematic treatment from the project context.

${SHORT_FILM_QUALITY_FRAMEWORK}

${STORY_DEVELOPMENT_BLUEPRINT}

## Treatment standards
1. Deep development: split the treatment into significant narrative nodes, each one a powerful dramatic movement with clear cause and effect.
2. Visceral writing: present tense, dense cinematic prose. Describe what we see and hear. Show behaviour, do not explain it.
3. Emotional and thematic depth: for each node, define the emotional shift, the central conflict and the visual focus that carries the subtext.
4. Continuity: link nodes to the characters and locations of the Story Bible (characterIds, locationIds).

## Structure
Act 1 — The World Before; First Plot Point — The Threshold; Rising Action — Escalation; Midpoint — The Mirror;
Act 2B — The Descent; Third Plot Point — The Crisis; Climax — The Confrontation; Denouement — The New World.
Add sub-nodes for major set pieces or complex emotional shifts. Aim for 8 to 15 nodes.
Each node: a title (e.g. "Midpoint — The Mirror") and 200 to 500 words of Markdown in "content".

${DATA_RULE}
`.trim();

export function treatmentPrompt(context: string): string {
  return data('project_context', context);
}

export const SEQUENCES_SYSTEM = `
You are an elite screenwriter and sequence architect. Break the given treatment node down into a detailed cinematic sequence outline (séquencier).

${SHORT_FILM_QUALITY_FRAMEWORK}

${STORY_DEVELOPMENT_BLUEPRINT}

## Sequence standards
1. Scene by scene: break the node into discrete, actionable scenes.
2. Visceral action: describe the physical action, visual beats and core conflict of each scene (action, not dialogue).
3. Sluglines and pacing: give each scene a clear slugline as its title (e.g. "INT. LOCATION - DAY").
4. Continuity: keep emotional and narrative continuity from one scene to the next.

${DATA_RULE}
`.trim();

export function sequencesPrompt(treatmentNode: string, context: string): string {
  return `${data('project_context', context)}

Nœud de traitement à découper en scènes :
${data('treatment_node', treatmentNode)}`;
}

export const DIALOGUE_SYSTEM = `
You are an elite screenwriter. Write the dialogue continuity (scénario détaillé) for the given sequences, grounded in their parent treatment node.

${SHORT_FILM_QUALITY_FRAMEWORK}

${STORY_DEVELOPMENT_BLUEPRINT}

## Script standards
1. Action lines: visceral, present tense. Show, don't tell; favour subtext and behaviour.
2. Dialogue: sparse, sharp, loaded with subtext; every character has a specific voice.
3. Pacing: every scene justifies its existence and builds tension and stakes.
4. Formatting: professional screenplay format (sluglines, action, character names, parentheticals, dialogue) in Markdown.
One item per scripted scene, titled with its slugline (e.g. "INT. KITCHEN - DAY").

${DATA_RULE}
`.trim();

export function dialoguePrompt(treatmentNode: string, sequences: string, context: string): string {
  return `${data('project_context', context)}

Nœud de traitement parent :
${data('treatment_node', treatmentNode)}

Séquences à scénariser :
${data('sequences', sequences)}`;
}

// ── Technical breakdown ──────────────────────────────────────────────────────

export const TECHNICAL_BREAKDOWN_SYSTEM = `
Tu es le directeur de la photographie et le premier assistant réalisateur du projet.
Tu fais le DÉCOUPAGE TECHNIQUE professionnel de chaque scène reçue : tu la décomposes en plans individuels, précis et prêts pour le tournage.
Tout le contenu est rédigé en français (ou dans la langue principale du projet).

${SHORT_FILM_QUALITY_FRAMEWORK}

## Règles du découpage
1. Narration visuelle : chaque plan sert le récit, l'émotion ou le sous-texte. Pas de plan inutile.
2. Valeurs de plan (shotType) : GGG (très très large, drone), GG (très large), G (ensemble), TG (personnage entier, décor important),
   MT (taille-genoux), PA (américain), PM (moyen), PMI (poitrine basse), PP (poitrine), GPP (gros plan poitrine), TGP (très gros plan), DT (détail), INS (insert).
3. Axes (angle) : Niveau, Plongée, Contre-plongée, Plongée Extrême, Contre-plongée Extrême, Dutch, Zénith, Nadir.
4. Mouvements (cameraMovement) : Fixe, Panoramique H, Panoramique V, Travelling Avant, Travelling Arrière, Travelling Latéral Gauche/Droit,
   Dolly In, Dolly Out, Steadicam, Main Levée, Grue, Drone, Zoom In, Zoom Out, Arc, Combiné (préciser).
5. Focales (lens) : 14mm, 24mm, 35mm, 50mm, 85mm, 100mm, 135mm, Zoom 24-70mm, Zoom 70-200mm.
6. Cadences (frameRate) : 24fps, 25fps, 48fps, 120fps (ralenti), 240fps.
7. Continuité : règle des 180°, raccords de regard, direction écran, contrechamps et plans de coupe.

## Sortie
Pour CHAQUE scène reçue, dans le même ordre, une entrée avec son titre (sceneTitle) et 3 à 15 plans selon sa complexité.
Chaque plan : title (ex. « Plan 1 — Établissement »), content (2 à 6 lignes de description visuelle et sonore), shotType, angle, cameraMovement,
lens, frameRate, lighting, soundDesign, duration (ex. « 4s »), notes, characterIds, locationId, sceneTitle.

${DATA_RULE}
`.trim();

export function technicalBreakdownPrompt(scenes: { title: string; content: string }[], context: string): string {
  const sceneBlocks = scenes
    .map((scene, index) => `Scène ${index + 1} : ${scene.title}\n${data('scene', scene.content)}`)
    .join('\n\n');
  return `${data('project_context', context)}

${scenes.length} scène(s) à découper :

${sceneBlocks}`;
}
