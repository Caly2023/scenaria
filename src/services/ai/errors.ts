/**
 * Stable error contract between the AI route (`/api/genkit/[flowName]`) and the UI.
 * The route answers `{ code, error, requestId }`; the client turns it into an `AiError`.
 * UI code shows `t(aiErrorKey(e))` (keys live under `errors.ai.*` in the locales).
 */
export type AiErrorCode =
  | 'RATE_LIMITED'
  | 'AI_QUOTA'
  | 'AI_UNAVAILABLE'
  | 'AI_BLOCKED'
  | 'IMAGE_REQUIRES_BILLING'
  | 'AI_BAD_OUTPUT'
  | 'INVALID_INPUT'
  | 'AUTH_REQUIRED'
  | 'NETWORK'
  | 'AI_ERROR';

export const AI_ERROR_CODES: readonly AiErrorCode[] = [
  'RATE_LIMITED',
  'AI_QUOTA',
  'AI_UNAVAILABLE',
  'AI_BLOCKED',
  'IMAGE_REQUIRES_BILLING',
  'AI_BAD_OUTPUT',
  'INVALID_INPUT',
  'AUTH_REQUIRED',
  'NETWORK',
  'AI_ERROR',
];

export class AiError extends Error {
  readonly code: AiErrorCode;
  readonly status?: number;
  readonly retryAfterSeconds?: number;
  readonly requestId?: string;

  constructor(
    code: AiErrorCode,
    message: string,
    options: { status?: number; retryAfterSeconds?: number; requestId?: string; cause?: unknown } = {},
  ) {
    super(message, options.cause === undefined ? undefined : { cause: options.cause });
    this.name = 'AiError';
    this.code = code;
    this.status = options.status;
    this.retryAfterSeconds = options.retryAfterSeconds;
    this.requestId = options.requestId;
  }
}

export function isAiError(error: unknown): error is AiError {
  return error instanceof AiError;
}

/** i18n key for any error thrown by the AI client (falls back to the generic message). */
export function aiErrorKey(error: unknown): `errors.ai.${AiErrorCode}` {
  return `errors.ai.${isAiError(error) ? error.code : 'AI_ERROR'}`;
}
