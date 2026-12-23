import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import type { ScriptDoctorInput, ScriptDoctorOutput } from '@shared/api';
import type { CallFlowOptions } from '@shared/flowCaller';
import type { DoctorMessage } from '../history';
import { changeToApprove } from '../history';
import { doctorSession, forgetDoctor } from '../session';

/** The phone's storage and the server, in memory. */
const mockStorage = new Map<string, string>();
type Call = { input: ScriptDoctorInput; options: CallFlowOptions; resolve: (output: ScriptDoctorOutput) => void; reject: (error: Error) => void };
const mockCalls: Call[] = [];
const mockExecuteTool = jest.fn<(call: { name: string }) => Promise<unknown>>();

jest.mock('@/lib/api', () => {
  let id = 0;
  return {
    newId: () => `id-${(id += 1)}`,
    callFlow: (_name: string, input: never, options: never) => new Promise((resolve, reject) => mockCalls.push({ input, options, resolve, reject } as unknown as Call)),
  };
});
jest.mock('@/lib/storage', () => ({
  readJson: (key: string) => JSON.parse(mockStorage.get(key) ?? 'null'),
  writeJson: (key: string, value: unknown) => (value === null ? mockStorage.delete(key) : mockStorage.set(key, JSON.stringify(value))),
  removeByPrefix: (prefix: string) => [...mockStorage.keys()].filter((key) => key.startsWith(prefix)).forEach((key) => mockStorage.delete(key)),
}));
jest.mock('@/lib/i18n', () => ({ __esModule: true, default: { t: (key: string) => key } }));
jest.mock('../context', () => ({ loadProjectSnapshot: async () => ({}), formatDoctorContext: () => 'context' }));
jest.mock('../tools', () => ({
  SENSITIVE_TOOLS: new Set(['update_primitives']),
  executeTool: (call: { name: string }) => mockExecuteTool(call),
}));

const KEY = 'scenaria:doctor:p1';
const tick = () => new Promise((resolve) => setTimeout(resolve, 0));
const text = (value: string): ScriptDoctorOutput => ({ message: { role: 'model', content: [{ text: value }] }, invalidToolRequests: [] });
const change = (refs: string[], explanation = 'Je propose ceci.'): ScriptDoctorOutput => ({
  message: { role: 'model', content: [{ text: explanation }, ...refs.map((ref) => ({ toolRequest: { name: 'update_primitives', ref, input: { stage: 'Treatment' } } }))] },
  invalidToolRequests: [],
});
const messages = () => doctorSession('p1').store.get().messages;
const lastMessage = () => messages().at(-1) as DoctorMessage;
/** The app is closed and opened again: only what the phone stored is left. */
function restartApp() {
  const saved = new Map(mockStorage);
  forgetDoctor();
  saved.forEach((value, key) => mockStorage.set(key, value));
}

beforeEach(() => {
  forgetDoctor();
  mockStorage.clear();
  mockCalls.length = 0;
  mockExecuteTool.mockReset().mockResolvedValue({ success: true });
  jest.spyOn(console, 'warn').mockImplementation(() => undefined);
});

describe('Script Doctor session', () => {
  it('keeps the question and finds its answer after the app was closed', async () => {
    doctorSession('p1').send('Que penses-tu du début ?', 'Treatment');
    await tick();
    const { jobId } = mockCalls[0].options;
    expect(jobId).toBeTruthy();

    restartApp();
    expect(lastMessage()).toMatchObject({ status: 'pending', jobId });
    doctorSession('p1').resume();
    doctorSession('p1').resume();
    await tick();
    expect(mockCalls).toHaveLength(2);
    expect(mockCalls[1].options).toMatchObject({ jobId, resume: true });
    expect(mockCalls[1].input).toMatchObject({ activeStage: 'Treatment', messages: [{ role: 'user', content: [{ text: 'Que penses-tu du début ?' }] }] });

    mockCalls[1].resolve(text('Il est trop long.'));
    await tick();
    expect(lastMessage()).toMatchObject({ status: 'done', content: 'Il est trop long.', turns: [{ role: 'model' }] });
    expect(lastMessage().jobId).toBeUndefined();
  });

  it('asks for each change, applies it once, then lets the assistant conclude', async () => {
    const session = doctorSession('p1');
    session.send('Corrige le traitement', 'Treatment');
    await tick();
    mockCalls[0].resolve(change(['r1', 'r2']));
    await tick();
    expect(lastMessage()).toMatchObject({ status: 'awaiting', content: 'Je propose ceci.' });
    expect(changeToApprove(lastMessage())).toMatchObject({ ref: 'r1' });

    void session.approve();
    void session.approve();
    await tick();
    expect(mockExecuteTool).toHaveBeenCalledTimes(1);
    expect(changeToApprove(lastMessage())).toMatchObject({ ref: 'r2' });

    // Closing the app does not lose the second approval.
    restartApp();
    expect(changeToApprove(lastMessage())).toMatchObject({ ref: 'r2' });
    void doctorSession('p1').approve();
    await tick();
    expect(mockCalls).toHaveLength(2);
    const sent = mockCalls[1].input.messages.at(-1);
    expect(sent?.content.map((part) => part.toolResponse?.ref)).toEqual(['r1', 'r2']);
    mockCalls[1].resolve(text('C’est fait.'));
    await tick();
    expect(lastMessage()).toMatchObject({ status: 'done', content: 'C’est fait.' });
  });

  it('leaves the project alone when the change is refused, or when the user writes something else', async () => {
    const session = doctorSession('p1');
    session.send('Corrige', 'Treatment');
    await tick();
    mockCalls[0].resolve(change(['r1']));
    await tick();
    session.send('Finalement non', 'Treatment');
    await tick();
    expect(mockExecuteTool).not.toHaveBeenCalled();
    expect(messages()[1]).toMatchObject({ status: 'done', content: 'Je propose ceci.\n\ndoctor.refused' });
    expect(mockCalls[1].input.messages[2]).toMatchObject({ role: 'tool', content: [{ toolResponse: { ref: 'r1', output: { cancelled: true } } }] });
  });

  it('tries again from the change already made, instead of making it twice', async () => {
    const session = doctorSession('p1');
    session.send('Corrige', 'Treatment');
    await tick();
    mockCalls[0].resolve(change(['r1']));
    await tick();
    void session.approve();
    await tick();
    mockCalls[1].reject(new Error('network'));
    await tick();
    expect(lastMessage()).toMatchObject({ status: 'error', errorKey: 'errors.ai.AI_ERROR' });

    session.retry();
    await tick();
    expect(mockCalls[2].input.messages.map((m) => m.role)).toEqual(['user', 'model', 'tool']);
    mockCalls[2].resolve(text('Voilà.'));
    await tick();
    expect(mockExecuteTool).toHaveBeenCalledTimes(1);
    expect(lastMessage()).toMatchObject({ status: 'done', content: 'Voilà.' });
  });

  it('forgets everything at sign-out, even an answer on its way', async () => {
    doctorSession('p1').send('Bonjour', 'Treatment');
    await tick();
    forgetDoctor();
    expect(mockCalls[0].options.signal?.aborted).toBe(true);
    mockCalls[0].resolve(text('Trop tard'));
    await tick();
    expect(mockStorage.has(KEY)).toBe(false);
    expect(messages()).toEqual([]);
  });
});
