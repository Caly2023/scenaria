import { beforeEach, describe, expect, it, vi } from 'vitest';
import { clearSavedDiscovery, DISCOVERY_MAX_AGE_MS, loadDiscovery, saveDiscovery, withoutStaleSessions } from '../discoveryPersistence';
import type { DiscoveryState } from '../discoverySlice';

class MemoryStorage implements Storage {
  private data = new Map<string, string>();
  get length() {
    return this.data.size;
  }
  clear() {
    this.data.clear();
  }
  getItem(key: string) {
    return this.data.get(key) ?? null;
  }
  key(index: number) {
    return [...this.data.keys()][index] ?? null;
  }
  removeItem(key: string) {
    this.data.delete(key);
  }
  setItem(key: string, value: string) {
    this.data.set(key, value);
  }
}

let local: MemoryStorage;
let session: MemoryStorage;

beforeEach(() => {
  local = new MemoryStorage();
  session = new MemoryStorage();
  vi.stubGlobal('window', { localStorage: local, sessionStorage: session });
});

const state = (updatedAt = Date.now(), pendingJobId: string | null = 'job-1'): DiscoveryState => ({
  currentIdea: 'Un phare',
  sessions: {
    'Un phare': { messages: [{ id: 'm1', role: 'user', content: 'Un phare' }], extractedData: null, pendingJobId, lastIdea: 'Un phare', updatedAt },
  },
});

describe('discovery persistence', () => {
  it('survives the app being closed (localStorage), answer in progress included', () => {
    saveDiscovery('alice', state());
    expect(local.getItem('scenaria:discovery:alice')).not.toBeNull();
    expect(loadDiscovery('alice')?.sessions['Un phare']?.pendingJobId).toBe('job-1');
    expect(loadDiscovery('bob')).toBeNull();
  });

  it('moves a conversation saved by an older version (sessionStorage)', () => {
    session.setItem('scenaria:discovery:alice', JSON.stringify(state()));
    expect(loadDiscovery('alice')?.currentIdea).toBe('Un phare');
    saveDiscovery('alice', state());
    expect(session.getItem('scenaria:discovery:alice')).toBeNull();
  });

  it('forgets conversations left alone for a week', () => {
    const now = Date.now();
    const old = state(now - DISCOVERY_MAX_AGE_MS - 1);
    expect(withoutStaleSessions(old, now)).toEqual({ sessions: {}, currentIdea: null });
    expect(withoutStaleSessions(state(now - 1000), now).sessions['Un phare']).toBeDefined();
  });

  it('keeps an idea whose conversation was not saved yet', () => {
    expect(withoutStaleSessions({ currentIdea: 'Nouvelle idée', sessions: {} }).currentIdea).toBe('Nouvelle idée');
  });

  it('removes everything at sign-out', () => {
    saveDiscovery('alice', state());
    session.setItem('scenaria:discovery:bob', '{}');
    local.setItem('scenaria_language', 'fr');
    clearSavedDiscovery();
    expect(local.length).toBe(1);
    expect(session.length).toBe(0);
  });
});
