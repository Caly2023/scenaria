import { describe, expect, it } from 'vitest';
import { readSynthesisField, startMessages, toDiscoveryTurns, writeSynthesisField, newMessage } from '../discoverySession';
import type { ExtractedData } from '@/types';

describe('discovery session helpers', () => {
  it('starts with the idea as the first user message', () => {
    const [first, ...rest] = startMessages('Un phare au bout du monde');
    expect(rest).toHaveLength(0);
    expect(first).toMatchObject({ role: 'user', content: 'Un phare au bout du monde' });
    expect(first.id).toMatch(/[0-9a-f-]{36}/);
  });

  it('gives every message its own id', () => {
    expect(newMessage('user', 'a').id).not.toBe(newMessage('user', 'a').id);
  });

  it('sends plain text turns and leaves out empty ones', () => {
    const turns = toDiscoveryTurns([newMessage('user', 'Idée'), newMessage('model', '  '), newMessage('model', 'Question ?')]);
    expect(turns).toEqual([
      { role: 'user', text: 'Idée' },
      { role: 'model', text: 'Question ?' },
    ]);
  });

  it('reads and writes metadata and top-level fields', () => {
    const data = { logline: 'L', metadata: { title: 'T', format: 'Feature', genre: 'Drame', tone: 'Sombre', languages: [], targetDuration: '', logline: 'L' } } as ExtractedData;
    expect(readSynthesisField(data, 'genre')).toBe('Drame');
    expect(readSynthesisField(data, 'synopsis')).toBe('');
    const edited = writeSynthesisField(writeSynthesisField(data, 'tone', 'Léger'), 'synopsis', 'S');
    expect(edited.metadata?.tone).toBe('Léger');
    expect(edited.metadata?.title).toBe('T');
    expect(edited.synopsis).toBe('S');
    expect(data.metadata?.tone).toBe('Sombre');
  });
});
