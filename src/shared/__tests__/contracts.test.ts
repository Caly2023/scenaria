import { describe, expect, expectTypeOf, it } from 'vitest';
import type * as Server from '@/services/ai/server/contracts';
import { stageRegistry } from '@/config/stageRegistry';
import { STAGES, type ChatMessage, type DiscoveryChatInput, type DiscoveryChatOutput, type InvalidToolRequest, type ProjectExtraction, type Question, type ScriptDoctorInput, type ScriptDoctorOutput } from '../api';

/**
 * The mobile app only sees src/shared/api.ts. These checks fail the web
 * typecheck (and this test) as soon as those types drift from the contracts.
 */
describe('shared API types', () => {
  it('match the server contracts', () => {
    expectTypeOf<Question>().toEqualTypeOf<Server.Question>();
    expectTypeOf<ProjectExtraction>().toEqualTypeOf<Server.ProjectExtraction>();
    expectTypeOf<ChatMessage>().toEqualTypeOf<Server.ChatMessage>();
    expectTypeOf<InvalidToolRequest>().toEqualTypeOf<Server.InvalidToolRequest>();
    expectTypeOf<DiscoveryChatInput>().toEqualTypeOf<Server.FlowInput<'discoveryChat'>>();
    expectTypeOf<DiscoveryChatOutput>().toEqualTypeOf<Server.FlowOutput<'discoveryChat'>>();
    expectTypeOf<ScriptDoctorInput>().toEqualTypeOf<Server.FlowInput<'scriptDoctor'>>();
    expectTypeOf<ScriptDoctorOutput>().toEqualTypeOf<Server.FlowOutput<'scriptDoctor'>>();
  });

  it('list the stages in the order and with the collections of the stage registry', () => {
    expect(STAGES.map((s) => s.id)).toEqual(stageRegistry.getAll().map((s) => s.id));
    for (const stage of STAGES) expect(stageRegistry.getCollectionName(stage.id)).toBe(stage.collection);
  });
});
