import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { settleWrite } from '../writes';

let mockOffline = false;
jest.mock('../network', () => ({ network: { isOffline: () => mockOffline } }));

beforeEach(() => {
  mockOffline = false;
  jest.useFakeTimers();
  jest.spyOn(console, 'warn').mockImplementation(() => undefined);
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('waiting for a write', () => {
  it('waits for the server while online, and throws its refusal', async () => {
    await expect(settleWrite(Promise.resolve())).resolves.toBeUndefined();
    await expect(settleWrite(Promise.reject(new Error('refused')))).rejects.toThrow('refused');
  });

  it('does not wait at all offline', async () => {
    mockOffline = true;
    await expect(settleWrite(new Promise(() => undefined))).resolves.toBeUndefined();
  });

  it('stops waiting for a silent server, and still reports a late refusal', async () => {
    let refuse: (error: Error) => void = () => undefined;
    const onLateFailure = jest.fn();
    const settled = settleWrite(new Promise((_, reject) => { refuse = reject; }), onLateFailure);
    await jest.advanceTimersByTimeAsync(8000);
    await settled;
    expect(onLateFailure).not.toHaveBeenCalled();
    refuse(new Error('too late'));
    await jest.advanceTimersByTimeAsync(0);
    expect(onLateFailure).toHaveBeenCalledTimes(1);
  });
});
