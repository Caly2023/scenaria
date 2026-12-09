import { BaseStageAgent } from './BaseStageAgent';
import type { AgentOutput, ContentPrimitive, ProjectContext, StageAnalysis } from '../types/stageContract';
import { geminiService } from '../services/geminiService';

function section(label: string, value: string | undefined): string | null {
  return value?.trim() ? `**${label}:** ${value}` : null;
}

export class StoryBibleAgent extends BaseStageAgent {
  readonly stageId = 'Story Bible' as const;

  async generate(context: ProjectContext): Promise<AgentOutput> {
    const unifiedCtx = await this.getUnifiedContext(context);
    const bible = await this.track(() => geminiService.generateStoryBible(unifiedCtx));

    const characters = bible.characters.map((c, i) =>
      this.buildPrimitive(
        `char_${i}`,
        c.name || `Personnage ${i + 1}`,
        [
          c.description,
          section('Backstory', c.backstory),
          section('Desire', c.desire),
          section('Wound', c.wound),
          section('Flaw', c.flaw),
          section('Arc', c.arc),
          section('Voice', c.voice),
          section('Relationships', c.relationships),
        ]
          .filter(Boolean)
          .join('\n\n'),
        'character',
        i,
        {
          tier: c.tier,
          referencePrompts: c.referencePrompts,
          age: c.age,
          role: c.role,
          backstory: c.backstory,
          desire: c.desire,
          wound: c.wound,
          flaw: c.flaw,
          arc: c.arc,
          voice: c.voice,
          relationships: c.relationships,
        },
      ),
    );

    const locations = bible.locations.map((l, i) =>
      this.buildPrimitive(
        `loc_${i}`,
        l.name || `Lieu ${i + 1}`,
        [
          l.description,
          section('Atmosphere', l.atmosphere),
          section('Symbolism', l.symbolism),
          section('Narrative Role', l.narrativeRole),
          section('Time of Day', l.timeOfDay),
        ]
          .filter(Boolean)
          .join('\n\n'),
        'location',
        characters.length + i,
        {
          referencePrompts: l.referencePrompts,
          type: l.type,
          atmosphere: l.atmosphere,
          symbolism: l.symbolism,
          narrativeRole: l.narrativeRole,
          timeOfDay: l.timeOfDay,
        },
      ),
    );

    return this.withEvaluation([...characters, ...locations], context);
  }

  async evaluate(content: ContentPrimitive[], context: ProjectContext) {
    const hasCharacters = content.some((p) => p.primitiveType === 'character');
    const hasLocations = content.some((p) => p.primitiveType === 'location');
    if (content.length > 0 && (!hasCharacters || !hasLocations)) {
      const analysis: StageAnalysis = this.buildAnalysis(
        'La bible est incomplète : il faut au moins un personnage et un lieu.',
        ['Personnages ou lieux manquants'],
        ['Générer les personnages et les lieux à partir du Project Brief'],
      );
      return { analysis, state: 'needs_improvement' as const };
    }
    return super.evaluate(content, context);
  }

  /** Characters and locations are long: the evaluation gets a summary. */
  protected insightText(content: ContentPrimitive[]): string {
    const field = (p: ContentPrimitive, key: string) => {
      const value = (p as unknown as Record<string, unknown>)[key];
      return typeof value === 'string' && value ? value : undefined;
    };
    const characters = content
      .filter((p) => p.primitiveType === 'character')
      .map((c) => `${c.title}${field(c, 'role') ? ` (${field(c, 'role')})` : ''}${field(c, 'arc') ? ` — arc: ${field(c, 'arc')}` : ''}`)
      .join(' | ');
    const locations = content
      .filter((p) => p.primitiveType === 'location')
      .map((l) => `${l.title}${field(l, 'symbolism') ? ` [${field(l, 'symbolism')}]` : ''}`)
      .join(' | ');
    return `CHARACTERS: ${characters}\nLOCATIONS: ${locations}`;
  }
}
