import { jest, describe, it, expect, beforeEach } from '@jest/globals';
import { updateDoc } from '@react-native-firebase/firestore';
import { loadProjectSnapshot, type ProjectSnapshot } from '../context';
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

let mockOffline = false;
jest.mock('@/lib/network', () => ({ network: { isOffline: () => mockOffline } }));

const ctx = (): ToolContext => ({ projectId: 'p1', onQuestions: jest.fn(), onSuggestedActions: jest.fn(), onShowStage: jest.fn() });

beforeEach(() => {
  jest.clearAllMocks();
  mockOffline = false;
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

  it('writes characters where the website reads them', async () => {
    await executeTool({ name: 'update_primitives', args: { stage: 'Story Bible', updates: [{ id: 'c1', fields: { title: 'Léa', content: 'Gardienne' } }] } }, ctx());
    expect(mockBatch.update).toHaveBeenCalledWith(expect.anything(), { title: 'Léa', content: 'Gardienne', name: 'Léa', description: 'Gardienne', updatedAt: 'now' });
  });

  it('adds blocks after the last one', async () => {
    const block = (id: string, order: number) => ({ id, title: '', content: '', primitiveType: '', order });
    jest.mocked(loadProjectSnapshot).mockResolvedValue({ stages: { Treatment: [block('a', 4), block('b', Number.MAX_SAFE_INTEGER)] } } as unknown as ProjectSnapshot);
    await executeTool({ name: 'add_primitives', args: { stage: 'Treatment', primitives: [{ title: 'Un' }, { title: 'Deux' }] } }, ctx());
    expect(mockBatch.set.mock.calls.map(([, data]) => data)).toMatchObject([{ title: 'Un', order: 5 }, { title: 'Deux', order: 6 }]);
  });

  it('does not wait for the server when offline: the change is already on the phone', async () => {
    mockOffline = true;
    mockBatch.commit.mockReturnValueOnce(new Promise(() => undefined));
    expect(await executeTool({ name: 'delete_primitives', args: { stage: 'Treatment', ids: ['b1'] } }, ctx())).toEqual({ success: true, deleted: ['b1'] });
  });

  it('tells the model when the server refuses a change', async () => {
    mockBatch.commit.mockRejectedValueOnce(new Error('permission-denied'));
    expect(await executeTool({ name: 'delete_primitives', args: { stage: 'Treatment', ids: ['b1'] } }, ctx())).toEqual({ success: false, error: 'permission-denied' });
  });

  it('changes only the project’s own fields, and never none', async () => {
    await executeTool({ name: 'sync_metadata', args: { metadata: { genre: 'Drame', tone: null, collaborators: ['x'] } } }, ctx());
    expect(await executeTool({ name: 'sync_metadata', args: { metadata: {} } }, ctx())).toMatchObject({ success: false });
    expect(jest.mocked(updateDoc).mock.calls).toEqual([[{ path: 'projects/p1' }, { 'metadata.genre': 'Drame', updatedAt: 'now' }]]);
  });

  it('offers to open a stage instead of leaving the conversation', async () => {
    const context = ctx();
    expect(await executeTool({ name: 'navigate_to_stage', args: { stage: 'Treatment' } }, context)).toEqual({ success: true });
    expect(context.onShowStage).toHaveBeenCalledWith('Treatment');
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
