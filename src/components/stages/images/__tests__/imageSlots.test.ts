import { describe, expect, it } from 'vitest';
import { buildImageSlots, MIN_IMAGE_SLOTS } from '../imageSlots';

const base = { images: [] as string[], fallbackPrompt: 'Portrait', pending: null, generatingIndex: null };

describe('buildImageSlots', () => {
  it('always offers at least four slots, only the first one unlocked', () => {
    const slots = buildImageSlots(base);
    expect(slots).toHaveLength(MIN_IMAGE_SLOTS);
    expect(slots.map((slot) => slot.state)).toEqual(['ready', 'locked', 'locked', 'locked']);
    expect(slots[2].prompt).toBe('Portrait');
  });

  it('unlocks the slot after each validated image', () => {
    const slots = buildImageSlots({ ...base, images: ['a.jpg', 'b.jpg'] });
    expect(slots.map((slot) => slot.state)).toEqual(['validated', 'validated', 'ready', 'locked']);
    expect(slots[1].imageUrl).toBe('b.jpg');
  });

  it('uses one slot per reference prompt, falling back to the first prompt', () => {
    const referencePrompts = Array.from({ length: 5 }, (_, i) => ({ prompt: `p${i}`, description: `d${i}` }));
    const slots = buildImageSlots({ ...base, referencePrompts });
    expect(slots).toHaveLength(5);
    expect(slots[4]).toMatchObject({ prompt: 'p4', description: 'd4' });
    const short = buildImageSlots({ ...base, referencePrompts: referencePrompts.slice(0, 1) });
    expect(short[3]).toMatchObject({ prompt: 'p0', description: '' });
  });

  it('shows a regenerated image as pending over the saved one', () => {
    const slots = buildImageSlots({ ...base, images: ['a.jpg'], pending: { url: 'new.jpg', index: 0 } });
    expect(slots[0]).toMatchObject({ state: 'pending', imageUrl: 'new.jpg' });
  });

  it('marks the slot being generated, even a validated one', () => {
    const slots = buildImageSlots({ ...base, images: ['a.jpg'], generatingIndex: 0 });
    expect(slots[0].state).toBe('generating');
    expect(slots[1].state).toBe('ready');
  });
});
