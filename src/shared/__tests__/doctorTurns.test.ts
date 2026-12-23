import { describe, expect, it } from 'vitest';
import type { ChatMessage } from '../api';
import { closePendingRequests, unansweredRequests } from '../doctorTurns';

const request = (name: string, ref?: string) => ({ toolRequest: { name, ...(ref ? { ref } : {}), input: {} } });
const response = (name: string, ref?: string) => ({ toolResponse: { name, ...(ref ? { ref } : {}), output: { success: true } } });

describe('unanswered tool requests', () => {
  it('lists the requests of the last model turn that have no response, in order', () => {
    const turns: ChatMessage[] = [
      { role: 'model', content: [request('get_stage_structure', 'r1'), request('update_primitives', 'r2'), request('delete_primitives', 'r3')] },
      { role: 'tool', content: [response('get_stage_structure', 'r1')] },
    ];
    expect(unansweredRequests(turns).map((call) => call.ref)).toEqual(['r2', 'r3']);
  });

  it('tells apart two calls to the same tool when the model gives no ref', () => {
    const asked: ChatMessage = { role: 'model', content: [request('update_primitives'), request('update_primitives')] };
    expect(unansweredRequests([asked])).toHaveLength(2);
    const half: ChatMessage[] = [asked, { role: 'tool', content: [response('update_primitives')] }];
    expect(unansweredRequests(half)).toHaveLength(1);
    // Every request gets exactly one response, or the model refuses the history.
    expect(closePendingRequests(half)[1].content).toHaveLength(2);
    expect(unansweredRequests(closePendingRequests(half))).toEqual([]);
  });

  it('has nothing to say about a finished answer', () => {
    expect(unansweredRequests([])).toEqual([]);
    const done: ChatMessage[] = [{ role: 'model', content: [{ text: 'Voilà.' }] }];
    expect(unansweredRequests(done)).toEqual([]);
    expect(closePendingRequests(done)).toBe(done);
  });
});
