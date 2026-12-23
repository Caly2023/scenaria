import { describe, it, expect } from '@jest/globals';
import { appendResponses, buildHistory, capHistory, changeToApprove, classifyComplexity, restoreMessages, type DoctorMessage } from '../history';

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

  it('leaves out the oldest exchanges, whole, once the conversation is too long for the server', () => {
    const exchange = (i: number) => [
      { role: 'user' as const, content: [{ text: `q${i}` }] },
      { role: 'model' as const, content: [{ toolRequest: { name: 't', input: {} } }] },
      { role: 'tool' as const, content: [{ toolResponse: { name: 't', output: {} } }] },
      { role: 'model' as const, content: [{ text: `r${i}` }] },
    ];
    const long = [0, 1, 2, 3].flatMap(exchange);
    expect(capHistory(long, 9)).toEqual([2, 3].flatMap(exchange));
    expect(capHistory(long, 160, JSON.stringify(exchange(3)).length)).toEqual(exchange(3));
    // The question being asked always goes, however long it is.
    expect(capHistory(exchange(0), 1, 1)).toEqual(exchange(0));
    expect(capHistory(long)).toEqual(long);
  });
});

describe('a conversation read back from the device', () => {
  const asked = { role: 'model' as const, content: [{ toolRequest: { name: 'update_primitives', ref: 'r1', input: { stage: 'Treatment' } } }] };
  const answered = { role: 'tool' as const, content: [{ toolResponse: { name: 'update_primitives', ref: 'r1', output: { success: true } } }] };
  const bot = (over: Partial<DoctorMessage>): DoctorMessage => ({ id: 'a', role: 'assistant', content: '', status: 'pending', ...over });

  it('goes on with an answer that was being written', () => {
    expect(restoreMessages([user('Bonjour'), bot({ jobId: 'j1' })])[1]).toMatchObject({ status: 'pending', jobId: 'j1' });
    expect(restoreMessages([user('Bonjour'), bot({ turns: [asked, answered] })])[1].status).toBe('pending');
  });

  it('asks again for an approval that was never given', () => {
    const [, message] = restoreMessages([user('Corrige'), bot({ turns: [asked] })]);
    expect(changeToApprove(message)).toMatchObject({ name: 'update_primitives', ref: 'r1' });
  });

  it('closes what is no longer the last word, and survives anything else', () => {
    expect(restoreMessages([user('Un'), bot({ status: 'error', errorKey: 'errors.ai.NETWORK' }), user('Deux')])[1]).toMatchObject({ status: 'done', errorKey: undefined });
    expect(restoreMessages(null)).toEqual([]);
    expect(restoreMessages([null, { id: 1 }, user('Un')])).toEqual([user('Un')]);
  });
});
