import { describe, it, expect } from 'vitest';
import { createRateLimiter } from '../rateLimit';

describe('createRateLimiter', () => {
  it('allows up to the limit, then blocks until the window resets', () => {
    let now = 0;
    const check = createRateLimiter(3, 60_000, () => now);

    expect(check('a').allowed).toBe(true);
    expect(check('a').allowed).toBe(true);
    expect(check('a').remaining).toBe(0);

    const blocked = check('a');
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBe(60);

    now = 60_000;
    expect(check('a').allowed).toBe(true);
  });

  it('counts each key separately', () => {
    const check = createRateLimiter(1, 60_000, () => 0);
    expect(check('a').allowed).toBe(true);
    expect(check('a').allowed).toBe(false);
    expect(check('b').allowed).toBe(true);
  });
});
