import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { deleteDoc } from '@react-native-firebase/firestore';
import { act, renderHook } from '@testing-library/react-native';
import { deleteProject, useProject, useProjects } from '../data';

/** The listeners under way, by what they read: the test answers in the server's place. */
const mockListeners = new Map<string, { onData: (snapshot: unknown) => void; onError: (error: unknown) => void }>();
jest.mock('@react-native-firebase/firestore', () => {
  const at = (_db: unknown, ...path: string[]) => ({ path: path.join('/') });
  return {
    collection: at,
    doc: at,
    query: (source: unknown) => source,
    where: () => null,
    orderBy: () => null,
    onSnapshot: ({ path }: { path: string }, onData: () => void, onError: () => void) => {
      mockListeners.set(path, { onData, onError });
      return () => void mockListeners.delete(path);
    },
    getDocs: async () => ({ docs: [] }),
    deleteDoc: jest.fn(),
  };
});
jest.mock('@/lib/firebase', () => ({ db: {} }));

const project = (id: string) => ({ id, exists: () => true, data: () => ({ metadata: { title: `Projet ${id}` } }) });
const says = (path: string, snapshot: unknown) => act(async () => mockListeners.get(path)?.onData(snapshot));
const fails = (path: string, code: string) => act(async () => mockListeners.get(path)?.onError({ code }));

beforeEach(() => {
  mockListeners.clear();
  jest.spyOn(console, 'warn').mockImplementation(() => undefined);
});

describe('one project, live', () => {
  it('never shows the previous project while the next one loads', async () => {
    const { result, rerender } = await renderHook(({ id }: { id: string }) => useProject(id), { initialProps: { id: 'A' } });
    expect(result.current).toMatchObject({ data: null, loading: true });
    await says('projects/A', project('A'));
    expect(result.current).toMatchObject({ data: { title: 'Projet A' }, loading: false });

    await rerender({ id: 'B' });
    expect(result.current).toMatchObject({ data: null, loading: true });
    expect([...mockListeners.keys()]).toEqual(['projects/B']);
  });

  it('keeps what was read when the reading fails, and reads again on request', async () => {
    const { result } = await renderHook(() => useProject('A'));
    await says('projects/A', project('A'));
    await fails('projects/A', 'firestore/unavailable');
    expect(result.current).toMatchObject({ data: { title: 'Projet A' }, error: { code: 'firestore/unavailable' } });

    await act(async () => result.current.retry());
    expect(result.current).toMatchObject({ loading: true, error: null });
    await says('projects/A', project('A'));
    expect(result.current).toMatchObject({ data: { title: 'Projet A' }, loading: false });
  });

  it('shows nothing more of a project deleted elsewhere while it is open', async () => {
    const { result } = await renderHook(() => useProject('A'));
    await says('projects/A', project('A'));
    await fails('projects/A', 'firestore/permission-denied');
    expect(result.current).toMatchObject({ data: null, loading: false, error: { code: 'firestore/permission-denied' } });
  });
});

describe('deleting a project', () => {
  it('takes it off the list at once, and puts it back if the server refuses', async () => {
    let refuse: (error: Error) => void = () => undefined;
    jest.mocked(deleteDoc).mockReturnValueOnce(new Promise((_, reject) => (refuse = reject)));
    const { result } = await renderHook(() => useProjects('me'));
    await says('projects', { docs: [project('A'), project('B')] });
    const titles = () => result.current.data.map(({ title }) => title);
    expect(titles()).toEqual(['Projet A', 'Projet B']);

    let deletion: Promise<void> = Promise.resolve();
    await act(async () => {
      deletion = deleteProject('A');
    });
    expect(titles()).toEqual(['Projet B']);

    await act(async () => {
      refuse(new Error('refused'));
      await deletion.catch(() => undefined);
    });
    await expect(deletion).rejects.toThrow('refused');
    expect(titles()).toEqual(['Projet A', 'Projet B']);
  });
});
