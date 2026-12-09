import { describe, expect, it } from 'vitest';
import { cn } from '../utils';

describe('cn', () => {
  it('keeps a text colour next to one of the app type sizes', () => {
    expect(cn('text-black', 'text-subhead')).toBe('text-black text-subhead');
    expect(cn('text-caption', 'text-body')).toBe('text-body');
  });
});
