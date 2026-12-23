import { jest, describe, it, expect, beforeEach } from '@jest/globals';
import { SENSITIVE_TOOLS, executeTool, type ToolContext } from '../tools';

const mockBatch = { update: jest.fn(), set: jest.fn(), delete: jest.fn(), commit: jest.fn(async () => undefined) };
jest.mock('@react-native-firebase/firestore', () => ({
  writeBatch: () => mockBatch,
  doc: (...path: unknown[]) => ({ path: path.slice(1).join('/') }),
  collection: (...path: unknown[]) => ({ path: path.slice(1).join('/') }),
  serverTimestamp: () => 'now',
  updateDoc: jest.fn(async () => undefined),
}));
jest.mock('@/lib/firebase', () => ({ db: {} }));
jest.mock('../context', () => ({ loadProjectSnapshot: jest.fn() }));

const ctx = (): ToolContext => ({ projectId: 'p1', onQuestions: jest.fn(), onSuggestedActions: jest.fn(), onNavigate: jest.fn() });

beforeEach(() => {
  jest.clearAllMocks();
});

describe('Script Doctor tools (mobile)', () => {
  it('asks approval before any change to the project', () => {
    for (const name of ['update_primitives', 'add_primitives', 'delete_primitives', 'sync_metadata']) expect(SENSITIVE_TOOLS.has(name)).toBe(true);
    expect(SENSITIVE_TOOLS.has('get_stage_structure')).toBe(false);
  });

  it('updates blocks with string fields only, in one batch', async () => {
    const result = await executeTool(
      { name: 'update_primitives', args: { stage: 'Treatment', updates: [{ id: 'b1', fields: { title: 'Nouveau', content: { not: 'a string' }, order: 'x' } }] } },
      ctx(),
    );
    expect(result).toEqual({ success: true, primitive_ids: ['b1'] });
    expect(mockBatch.update).toHaveBeenCalledWith(
      { path: 'projects/p1/treatment_primitives/b1' },
      { title: 'Nouveau', content: '{"not":"a string"}', updatedAt: 'now' },
    );
    expect(mockBatch.commit).toHaveBeenCalled();
  });

  it('refuses an unknown stage', async () => {
    expect(await executeTool({ name: 'delete_primitives', args: { stage: 'Nope', ids: ['b1'] } }, ctx())).toMatchObject({ success: false });
    expect(mockBatch.commit).not.toHaveBeenCalled();
  });

  it('shows the questionnaire and tells the model to stop there', async () => {
    const context = ctx();
    const questions = [{ question: 'Quel ton ?', options: ['Sombre', 'Léger'] }];
    const result = await executeTool({ name: 'ask_questions', args: { questions } }, context);
    expect(context.onQuestions).toHaveBeenCalledWith(questions);
    expect(String(result.note)).toMatch(/sans répéter les questions/);
  });

  it('sends the user to the website for what the app does not do', async () => {
    const result = await executeTool({ name: 'trigger_stage_generation', args: { stage: 'Treatment' } }, ctx());
    expect(result).toMatchObject({ success: false });
    expect(String(result.error)).toMatch(/site Scenaria/);
  });
});
