import { describe, it, expect } from 'vitest';
import { classifyError, getErrorMessage } from '../../lib/errorClassifier';
import { AiError } from '../ai/errors';
import { primitiveData } from '../../utils/scriptDoctorUtils';

describe('classifyError', () => {
  it('classifies by code, never by message text', () => {
    expect(classifyError(new Error('author field missing')).type).toBe('UnknownError');
    expect(classifyError({ code: 'permission-denied', message: 'x' })).toMatchObject({ type: 'AuthError', code: 'permission-denied' });
    expect(classifyError({ code: 'not-found', message: 'x' })).toMatchObject({ type: 'NotFoundError', canRetry: true });
  });

  it('keeps the AiError code and never retries it', () => {
    expect(classifyError(new AiError('AI_QUOTA', 'quota', { status: 429 }))).toMatchObject({ type: 'QuotaError', code: 'AI_QUOTA', canRetry: false });
  });

  it('shows this layer’s own (French) messages as they are', () => {
    expect(getErrorMessage(new Error('Choisissez le bloc à modifier.'))).toBe('Choisissez le bloc à modifier.');
  });
});

describe('primitiveData', () => {
  it('writes text fields as strings and drops id and timestamps', () => {
    const data = primitiveData('Treatment', { id: 'a', createdAt: 1, updatedAt: 2, title: 'T', content: { beats: [1] }, order: 3 });
    expect(data).toEqual({ title: 'T', content: '{"beats":[1]}', order: 3 });
  });
});
