import 'server-only';
import type { AiErrorCode } from '@/services/ai/errors';

/**
 * Maps any error thrown by a flow to the stable `{ code, error }` contract of
 * the AI route. The French text is a fallback for clients without i18n; the
 * UI shows `errors.ai.<code>`. Upstream messages are never returned: they hold
 * Google URLs, quota metric names and project details.
 */

export interface HttpError {
  status: number;
  code: AiErrorCode;
  message: string;
  retryAfterSeconds?: number;
}

export const AI_ERROR_MESSAGES: Record<AiErrorCode, string> = {
  RATE_LIMITED: 'Trop de requêtes. Réessayez dans un instant.',
  AI_QUOTA: 'Quota gratuit Gemini atteint. Réessayez plus tard.',
  AI_UNAVAILABLE: "Le service d'IA est momentanément indisponible. Réessayez dans un instant.",
  AI_BLOCKED: "La demande a été bloquée par les filtres de sécurité de l'IA. Reformulez-la.",
  IMAGE_REQUIRES_BILLING:
    "La génération d'images nécessite une clé Gemini avec facturation activée (non incluse dans l'offre gratuite).",
  AI_BAD_OUTPUT: "L'IA a renvoyé une réponse inexploitable. Réessayez.",
  INVALID_INPUT: 'Requête invalide.',
  AUTH_REQUIRED: 'Connexion requise.',
  NETWORK: 'Connexion au serveur impossible.',
  AI_ERROR: "Une erreur est survenue avec l'IA. Réessayez.",
};

interface ErrorLike {
  name?: string;
  status?: unknown;
  message?: unknown;
  originalMessage?: unknown;
  cause?: unknown;
  detail?: { response?: { finishReason?: unknown }; finishReason?: unknown };
  responseMetadata?: { retryAfterMs?: unknown };
}

/** The error and its causes, outermost first. */
function chainOf(error: unknown): ErrorLike[] {
  const chain: ErrorLike[] = [];
  let current: unknown = error;
  while (current && typeof current === 'object' && chain.length < 8) {
    chain.push(current as ErrorLike);
    current = (current as ErrorLike).cause;
  }
  return chain;
}

function make(code: AiErrorCode, status: number, retryAfterSeconds?: number): HttpError {
  return { status, code, message: AI_ERROR_MESSAGES[code], ...(retryAfterSeconds ? { retryAfterSeconds } : {}) };
}

export function toHttpError(error: unknown): HttpError {
  const chain = chainOf(error);
  const status = chain.find((e) => typeof e.status === 'string')?.status as string | undefined;

  const isBlocked = chain.some(
    (e) =>
      e.name === 'GenerationBlockedError' ||
      e.detail?.response?.finishReason === 'blocked' ||
      e.detail?.finishReason === 'blocked',
  );
  if (isBlocked) return make('AI_BLOCKED', 422);

  if (chain.some((e) => e.originalMessage === 'IMAGE_REQUIRES_BILLING' || e.message === 'IMAGE_REQUIRES_BILLING')) {
    return make('IMAGE_REQUIRES_BILLING', 403);
  }

  switch (status) {
    case 'RESOURCE_EXHAUSTED': {
      const ms = chain.map((e) => e.responseMetadata?.retryAfterMs).find((v) => typeof v === 'number') as
        | number
        | undefined;
      return make('AI_QUOTA', 429, ms ? Math.max(1, Math.ceil(ms / 1000)) : 60);
    }
    case 'UNAVAILABLE':
    case 'DEADLINE_EXCEEDED':
      return make('AI_UNAVAILABLE', 503);
    case 'INVALID_ARGUMENT':
      // Input was validated by the route, so this is bad model output or history.
      return make('AI_BAD_OUTPUT', 502);
    case 'UNAUTHENTICATED':
      return make('AUTH_REQUIRED', 401);
    default:
      return make('AI_ERROR', 500);
  }
}
