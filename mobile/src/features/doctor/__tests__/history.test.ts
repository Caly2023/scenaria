import { describe, it, expect } from '@jest/globals';
import { appendResponses, buildHistory, classifyComplexity, type DoctorMessage } from '../history';

const user = (content: string): DoctorMessage => ({ id: content, role: 'user', content, status: 'done' });

describe('Script Doctor history', () => {
  it('sends user text, then each answer exactly as the model produced it', () => {
    const turns = [
      { role: 'model' as const, content: [{ toolRequest: { name: 'get_stage_structure', ref: 'r1', input: {} } }] },
      { role: 'tool' as const, content: [{ toolResponse: { name: 'get_stage_structure', ref: 'r1', output: { success: true } } }] },
      { role: 'model' as const, content: [{ text: 'Voilà.' }] },
    ];
    const history = buildHistory([user('Bonjour'), { id: 'a', role: 'assistant', content: 'Voilà.', status: 'done', turns }]);
    expect(history).toEqual([{ role: 'user', content: [{ text: 'Bonjour' }] }, ...turns]);
  });

  it('answers a tool request left without response, so the history stays valid', () => {
    const turns = [{ role: 'model' as const, content: [{ toolRequest: { name: 'delete_primitives', ref: 'r2', input: {} } }] }];
    const history = buildHistory([user('Supprime'), { id: 'a', role: 'assistant', content: '', status: 'awaiting', turns }]);
    expect(history[2]).toMatchObject({ role: 'tool', content: [{ toolResponse: { name: 'delete_primitives', ref: 'r2' } }] });
  });

  it('leaves out failed and unfinished answers', () => {
    const history = buildHistory([
      { id: 'x', role: 'assistant', content: 'orphelin', status: 'done' },
      user('Question'),
      { id: 'e', role: 'assistant', content: '', status: 'error' },
    ]);
    expect(history).toEqual([{ role: 'user', content: [{ text: 'Question' }] }]);
  });

  it('adds tool responses to the last tool turn, or a new one', () => {
    const part = { toolResponse: { name: 't', output: {} } };
    expect(appendResponses([{ role: 'model', content: [] }], [part])).toEqual([{ role: 'model', content: [] }, { role: 'tool', content: [part] }]);
    expect(appendResponses([{ role: 'tool', content: [part] }], [part])).toEqual([{ role: 'tool', content: [part, part] }]);
    expect(appendResponses([], [])).toEqual([]);
  });

  it('thinks more for changes than for short questions', () => {
    expect(classifyComplexity('Réécris la scène 3')).toBe('complex');
    expect(classifyComplexity('Pourquoi ?')).toBe('moderate');
    expect(classifyComplexity('Merci')).toBe('simple');
  });
});
