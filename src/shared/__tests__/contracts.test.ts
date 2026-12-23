import { describe, expect, expectTypeOf, it } from 'vitest';
import type * as Server from '@/services/ai/server/contracts';
import { FLOW_CONTRACTS } from '@/services/ai/server/contracts';
import { stageRegistry } from '@/config/stageRegistry';
import { STAGES, type ChatMessage, type DiscoveryChatInput, type DiscoveryChatOutput, type InvalidToolRequest, type ProjectExtraction, type Question, type ScriptDoctorInput, type ScriptDoctorOutput } from '../api';
import { createMessage, toDiscoveryTurns } from '../discovery';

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

  it('let a discovery conversation of any length go on', () => {
    const conversation = Array.from({ length: 140 }, (_, i) => createMessage(`${i}`, i % 2 === 0 ? 'user' : 'model', `Message ${i}`));
    const messages = toDiscoveryTurns(conversation);
    expect(FLOW_CONTRACTS.discoveryChat.input.safeParse({ idea: 'Un phare', messages }).success).toBe(true);
    expect(messages.at(-1)?.text).toBe('Message 139');
    // One turn more would be refused: the limit here is the server's own.
    expect(FLOW_CONTRACTS.discoveryChat.input.safeParse({ idea: 'Un phare', messages: [...messages, messages[0]] }).success).toBe(false);
  });
});
