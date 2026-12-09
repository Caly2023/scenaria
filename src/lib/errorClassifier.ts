import { isAiError, type AiErrorCode } from '@/services/ai/errors';
import { errorMessage } from '@/utils/actionUtils';

type ErrorType = 'NetworkError' | 'AuthError' | 'QuotaError' | 'ValidationError' | 'NotFoundError' | 'UnknownError';

export interface ClassifiedError {
  type: ErrorType;
  /** The stable code when there is one (AiError code, Firestore / DataError code). */
  code?: string;
  message: string;
  canRetry: boolean;
  /** Localised message for the user. */
  userMessage: string;
}

const AI_ERROR_TYPES: Record<AiErrorCode, ErrorType> = {
  RATE_LIMITED: 'QuotaError',
  AI_QUOTA: 'QuotaError',
  AI_UNAVAILABLE: 'NetworkError',
  NETWORK: 'NetworkError',
  AI_BLOCKED: 'ValidationError',
  IMAGE_REQUIRES_BILLING: 'ValidationError',
  AI_BAD_OUTPUT: 'UnknownError',
  INVALID_INPUT: 'ValidationError',
  AUTH_REQUIRED: 'AuthError',
  AI_ERROR: 'UnknownError',
};

/** Firestore / DataError codes (`permission-denied`, `not-found`...). */
const DATA_ERROR_TYPES: Record<string, ErrorType> = {
  'permission-denied': 'AuthError',
  unauthenticated: 'AuthError',
  'not-found': 'NotFoundError',
  'resource-exhausted': 'QuotaError',
  unavailable: 'NetworkError',
  'deadline-exceeded': 'NetworkError',
  'invalid-argument': 'ValidationError',
  'failed-precondition': 'ValidationError',
};

/**
 * Classifies by stable code only: AiError codes, then Firestore / DataError
 * codes. Message text is never matched (an "author" field is not an auth error).
 * Nothing is retried automatically except a missing document (resync).
 */
export function classifyError(error: unknown): ClassifiedError {
  const message = error instanceof Error ? error.message : String((error as { message?: unknown } | null)?.message ?? error);
  if (isAiError(error)) {
    return { type: AI_ERROR_TYPES[error.code], code: error.code, message, canRetry: false, userMessage: errorMessage(error) };
  }
  const rawCode = (error as { code?: unknown } | null)?.code;
  const code = typeof rawCode === 'string' ? rawCode : undefined;
  const type = (code && DATA_ERROR_TYPES[code]) || 'UnknownError';
  return { type, code, message, canRetry: type === 'NotFoundError', userMessage: code ? errorMessage(error) : getErrorMessage(error) };
}

/**
 * Message to show for any thrown value: localised for AiError and coded data
 * errors; otherwise the error's own message (this layer throws French messages).
 */
export function getErrorMessage(error: unknown): string {
  if (isAiError(error)) return errorMessage(error);
  if (typeof (error as { code?: unknown } | null)?.code === 'string') return errorMessage(error);
  if (error instanceof Error && error.message) return error.message;
  if (typeof error === 'string') return error;
  return errorMessage(error);
}
