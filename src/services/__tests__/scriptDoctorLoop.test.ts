import { describe, it, expect, vi } from 'vitest';
import { runDoctorLoop, MAX_ITERATIONS } from '../script-doctor/agent';
import { buildHistory, closePendingRequests } from '../../utils/scriptDoctorUtils';
import type { ChatMessage } from '../../types/scriptDoctor';

const SENSITIVE = new Set(['update_primitives', 'delete_primitives']);
const userTurn: ChatMessage = { role: 'user', content: [{ text: 'Corrige la scène 2' }] };

function modelTurn(...requests: { name: string; ref: string; input?: unknown }[]): ChatMessage {
  return { role: 'model', content: [{ reasoning: 'je réfléchis', metadata: { thoughtSignature: 'sig' } }, ...requests.map((toolRequest) => ({ toolRequest }))] };
}

function loop(replies: { message: ChatMessage; invalidToolRequests?: { name: string; ref?: string; error: string }[] }[]) {
  const callModel = vi.fn();
  for (const reply of replies) callModel.mockResolvedValueOnce({ invalidToolRequests: [], ...reply });
  const executeTool = vi.fn(async (call: { name: string }) => ({ success: true, ran: call.name }));
  const onThought = vi.fn();
  const run = runDoctorLoop({
    history: [userTurn],
    context: 'ctx',
    activeStage: 'Sequencer',
    complexity: 'moderate',
    callModel,
    isSensitive: (name) => SENSITIVE.has(name),
    executeTool,
    onThought,
  });
  return { run, callModel, executeTool, onThought };
}

describe('Script Doctor loop', () => {
  it('runs safe tools, sends their results back and finishes with the text answer', async () => {
    const { run, callModel, executeTool, onThought } = loop([
      { message: modelTurn({ name: 'get_stage_structure', ref: 'a', input: { stage_id: 'Sequencer' } }) },
      { message: { role: 'model', content: [{ text: 'Voilà.' }] } },
    ]);
    const result = await run;
    expect(result).toMatchObject({ status: 'done', text: 'Voilà.' });
    expect(executeTool).toHaveBeenCalledTimes(1);
    expect(onThought).toHaveBeenCalledWith('je réfléchis');
    // Second call: history + model turn (unchanged, signature kept) + tool turn answering ref "a".
    const sent = callModel.mock.calls[1][0].messages as ChatMessage[];
    expect(sent[1].content[0].metadata).toEqual({ thoughtSignature: 'sig' });
    expect(sent[2]).toEqual({ role: 'tool', content: [{ toolResponse: { name: 'get_stage_structure', ref: 'a', output: { success: true, ran: 'get_stage_structure' } } }] });
  });

  it('pauses on a sensitive tool and keeps the responses already computed in that turn', async () => {
    const { run, executeTool } = loop([
      { message: modelTurn({ name: 'get_stage_structure', ref: 'a' }, { name: 'update_primitives', ref: 'b' }) },
    ]);
    const result = await run;
    expect(result.status).toBe('paused');
    if (result.status !== 'paused') return;
    expect(result.pending).toEqual([{ name: 'update_primitives', args: {}, ref: 'b' }]);
    expect(result.completed).toHaveLength(1);
    expect(result.completed[0].toolResponse?.ref).toBe('a');
    expect(executeTool).toHaveBeenCalledTimes(1);
    expect(executeTool).not.toHaveBeenCalledWith(expect.objectContaining({ name: 'update_primitives' }));
  });

  it('answers invalid tool requests with an error instead of running them', async () => {
    const { run, callModel, executeTool } = loop([
      {
        message: modelTurn({ name: 'delete_primitives', ref: 'x', input: { ids: 'nope' } }),
        invalidToolRequests: [{ name: 'delete_primitives', ref: 'x', error: 'ids : Expected array' }],
      },
      { message: { role: 'model', content: [{ text: 'Désolé.' }] } },
    ]);
    expect((await run).status).toBe('done');
    expect(executeTool).not.toHaveBeenCalled();
    const toolTurn = (callModel.mock.calls[1][0].messages as ChatMessage[])[2];
    expect(toolTurn.content[0].toolResponse?.output).toMatchObject({ success: false });
  });

  it('stops after MAX_ITERATIONS with a status', async () => {
    const replies = Array.from({ length: MAX_ITERATIONS }, (_, i) => ({ message: modelTurn({ name: 'fetch_project_state', ref: `r${i}` }) }));
    const { run } = loop(replies);
    expect((await run).status).toBe('max_iterations');
  });
});

describe('Script Doctor history', () => {
  const pausedTurns: ChatMessage[] = [
    modelTurn({ name: 'get_stage_structure', ref: 'a' }, { name: 'update_primitives', ref: 'b' }),
    { role: 'tool', content: [{ toolResponse: { name: 'get_stage_structure', ref: 'a', output: { success: true } } }] },
  ];

  it('answers every pending request as cancelled', () => {
    const closed = closePendingRequests(pausedTurns);
    expect(closed).toHaveLength(2);
    const refs = closed[1].content.map((p) => p.toolResponse?.ref);
    expect(refs).toEqual(['a', 'b']);
    expect(closed[1].content[1].toolResponse?.output).toMatchObject({ success: false, cancelled: true });
  });

  it('leaves a complete history unchanged', () => {
    const complete = closePendingRequests(pausedTurns);
    expect(closePendingRequests(complete)).toEqual(complete);
  });

  it('builds the history from messages without merging turns', () => {
    const history = buildHistory([
      { id: '1', role: 'user', content: 'Corrige', timestamp: 1 },
      { id: '2', role: 'assistant', content: '...', timestamp: 2, turns: pausedTurns },
      { id: '3', role: 'user', content: 'Autre chose', timestamp: 3 },
      { id: '4', role: 'assistant', content: 'Error: boom', status: '❌ Error', timestamp: 4 },
    ]);
    expect(history.map((m) => m.role)).toEqual(['user', 'model', 'tool', 'user']);
    expect(history[2].content).toHaveLength(2);
  });
});
