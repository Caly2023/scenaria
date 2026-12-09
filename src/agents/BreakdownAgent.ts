import { BaseStageAgent } from './BaseStageAgent';
import { AgentOutput, ContentPrimitive, ProjectContext } from '../types/stageContract';
import { geminiService } from '../services/geminiService';
import type { Shot } from '../types';

/**
 * BREAKDOWN AGENT — Découpage Technique
 *
 * Strategy:
 *  1. Read all `script_scene` primitives from the Dialogue Continuity stage.
 *  2. Send them to the `technicalBreakdown` flow, a few scenes per call.
 *  3. The flow returns one shot list per scene (plans), each with full cinematic values:
 *       cadrage · axe · mouvement caméra · focale · cadence · éclairage · son · durée · notes DP
 *  4. Each shot is persisted as an individual ContentPrimitive (type: 'shot').
 *  5. Shots link back to their parent scene via `metadata.parentSceneId`.
 */
export class BreakdownAgent extends BaseStageAgent {
  readonly stageId = 'Technical Breakdown' as const;

  /** Scenes per request: fewer calls against the free tier's daily quota. */
  static readonly SCENES_PER_CALL = 4;

  async generate(context: ProjectContext): Promise<AgentOutput> {
    const scenes = (context.stageContents['Dialogue Continuity'] || []).filter((s) => s.content?.trim());
    if (!scenes.length) {
      throw new Error('La continuité dialoguée est vide : générez-la avant le découpage technique.');
    }

    const unifiedCtx = await this.getUnifiedContext(context);
    const allShots: ContentPrimitive[] = [];
    for (let start = 0; start < scenes.length; start += BreakdownAgent.SCENES_PER_CALL) {
      const batch = scenes.slice(start, start + BreakdownAgent.SCENES_PER_CALL);
      const shotLists = await this.track(() =>
        geminiService.generateTechnicalBreakdownBatch(
          batch.map((scene, i) => ({ title: scene.title || `Scène ${start + i + 1}`, content: scene.content })),
          unifiedCtx,
        ),
      );
      batch.forEach((scene, i) => {
        for (const shot of shotLists[i] ?? []) {
          allShots.push(this.buildShotPrimitive(shot, scene.id, scene.title || `Scène ${start + i + 1}`, allShots.length));
        }
      });
    }
    if (allShots.length === 0) throw new Error("L'IA n'a produit aucun plan pour ces scènes.");
    return this.withEvaluation(allShots, context);
  }

  // ── Build Primitive ──────────────────────────────────────────────────────────

  /**
   * Converts a raw Shot object (from Genkit) into a typed ContentPrimitive.
   * The `content` field is a rich Markdown card (readable in the UI).
   * All cinematic values are also stored in `metadata` for programmatic access.
   */
  private buildShotPrimitive(
    shot: Shot,
    parentSceneId: string,
    parentSceneTitle: string,
    order: number
  ): ContentPrimitive {
    const content = this.buildShotMarkdown(shot);

    return this.buildPrimitive(
      `shot_${order}`,
      shot.title || `Plan ${order + 1}`,
      content,
      'shot',
      order,
      {
        metadata: {
          // ── Parent linkage ────────────────────────────────────────────────
          parentSceneId,
          parentSceneTitle,
          sceneTitle: parentSceneTitle,
          // ── Cinematic values ──────────────────────────────────────────────
          shotType:       shot.shotType       || 'PM',
          angle:          shot.angle          || 'Niveau',
          cameraMovement: shot.cameraMovement || 'Fixe',
          lens:           shot.lens,
          frameRate:      shot.frameRate      || '24fps',
          lighting:       shot.lighting,
          soundDesign:    shot.soundDesign,
          duration:       shot.duration,
          notes:          shot.notes,
          characterIds:   shot.characterIds   || [],
          locationId:     shot.locationId,
        },
      }
    );
  }

  /**
   * Renders a rich Markdown card for the shot — displayed in the UI panel.
   * Follows the "découpage technique" sheet format used in professional production.
   */
  private buildShotMarkdown(shot: Shot): string {
    const lines: string[] = [
      `## 🎬 ${shot.title || 'Plan'}`,
      ``,
      `| Paramètre | Valeur |`,
      `|-----------|--------|`,
      `| **Cadrage** | ${shot.shotType || '—'} |`,
      `| **Axe** | ${shot.angle || '—'} |`,
      `| **Mouvement** | ${shot.cameraMovement || '—'} |`,
      `| **Focale** | ${shot.lens || '—'} |`,
      `| **Cadence** | ${shot.frameRate || '24fps'} |`,
      `| **Durée** | ${shot.duration || '—'} |`,
      ``,
      `### 📷 Action visuelle`,
      shot.content || '—',
    ];

    if (shot.lighting) {
      lines.push(``, `### 💡 Éclairage`, shot.lighting);
    }

    if (shot.soundDesign) {
      lines.push(``, `### 🔊 Son & Ambiance`, shot.soundDesign);
    }

    if (shot.notes) {
      lines.push(``, `### 📝 Notes Réalisation / DP`, shot.notes);
    }

    if (shot.characterIds?.length) {
      lines.push(``, `**Personnages :** ${shot.characterIds.join(', ')}`);
    }

    if (shot.locationId) {
      lines.push(`**Lieu :** ${shot.locationId}`);
    }

    return lines.join('\n');
  }

  // ── Evaluate ─────────────────────────────────────────────────────────────────

  protected emptyAnalysis() {
    return this.buildAnalysis(
      'Aucun plan dans le découpage technique.',
      ['Découpage technique vide'],
      ['Lancer la génération du découpage technique'],
    );
  }

  /** Statistics plus the first shots: the full list would be too long. */
  protected insightText(content: ContentPrimitive[]): string {
    const scenes = new Set(content.map((p) => p.metadata?.parentSceneId).filter(Boolean)).size;
    const average = scenes > 0 ? (content.length / scenes).toFixed(1) : '—';
    const sample = content
      .slice(0, 6)
      .map((p) => `[${p.title}]\n${p.content}`)
      .join('\n\n---\n\n');
    return `STATISTIQUES: ${content.length} plans | ${scenes} scènes | ~${average} plans/scène\n\n${sample}`;
  }
}
