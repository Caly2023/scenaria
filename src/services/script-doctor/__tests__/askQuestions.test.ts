import { describe, expect, it } from 'vitest';
import type { ScriptDoctorMessage } from '@/types/scriptDoctor';
import { askQuestions } from '../uiTools';
import type { ToolHandler } from '../toolTypes';

const { validateToolInput } = await import('@/services/ai/server/toolSchemas');

const QUESTIONS = [{ question: 'Quelle piste pour la scène 3 ?', options: ['Couper le dialogue', 'Ajouter un silence'] }];

function runWith(messages: ScriptDoctorMessage[], args: Record<string, unknown>) {
  let state = messages;
  const context = {
    botMsgId: 'bot',
    setDoctorMessages: (update: ScriptDoctorMessage[] | ((prev: ScriptDoctorMessage[]) => ScriptDoctorMessage[])) => {
      state = typeof update === 'function' ? update(state) : update;
    },
  } as unknown as Parameters<ToolHandler>[1];
  return askQuestions(args, context).then((result) => ({ result, state }));
}

describe('ask_questions (Script Doctor)', () => {
  it('validates the questionnaire like the discovery one', () => {
    expect(validateToolInput('ask_questions', { questions: QUESTIONS })).toBeNull();
    expect(validateToolInput('ask_questions', { questions: [] })).not.toBeNull();
    expect(validateToolInput('ask_questions', { questions: [{ question: 'Q', options: ['seule'] }] })).not.toBeNull();
  });

  it('puts the questions on the answer being written, and tells the model to stop there', async () => {
    const messages: ScriptDoctorMessage[] = [
      { id: 'user', role: 'user', content: 'Aide-moi', timestamp: 1 },
      { id: 'bot', role: 'assistant', content: '...', timestamp: 2 },
    ];
    const { result, state } = await runWith(messages, { questions: QUESTIONS });
    expect(result.success).toBe(true);
    expect(String(result.note)).toMatch(/sans répéter les questions/);
    expect(state[1].questions).toEqual(QUESTIONS);
    expect(state[0]).not.toHaveProperty('questions');
  });
});
