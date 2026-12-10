import { type NextRequest, NextResponse } from 'next/server';
import { flows } from '@/services/ai/flows';
import { FLOW_CONTRACTS, isFlowName } from '@/services/ai/server/contracts';
import type { AiErrorCode } from '@/services/ai/errors';
import { AuthError, getBearerToken, verifyFirebaseIdToken } from '@/lib/server/auth';
import { createRateLimiter } from '@/lib/server/rateLimit';
import { MAX_BODY_BYTES } from '@/lib/server/requestGuards';
import { AI_ERROR_MESSAGES, toHttpError } from '@/lib/server/httpErrors';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 120;

// Per-user limits (per function instance, see rateLimit.ts).
const textLimiter = createRateLimiter(30, 60_000);
const imageLimiter = createRateLimiter(10, 60_000);
const IMAGE_FLOWS: ReadonlySet<string> = new Set(['characterImage']);

function errorResponse(status: number, code: AiErrorCode, requestId: string, retryAfterSeconds?: number) {
  return NextResponse.json(
    { code, error: AI_ERROR_MESSAGES[code], requestId },
    { status, headers: retryAfterSeconds ? { 'Retry-After': String(retryAfterSeconds) } : undefined },
  );
}

/**
 * POST /api/genkit/[flowName]
 * auth → rate limit → body size → input validation → flow → `{ code, error, requestId }` on failure.
 */
export async function POST(request: NextRequest, { params }: { params: Promise<{ flowName: string }> }) {
  const requestId = crypto.randomUUID();
  const { flowName } = await params;

  if (!isFlowName(flowName)) {
    return NextResponse.json({ code: 'INVALID_INPUT', error: 'Flux inconnu.', requestId }, { status: 404 });
  }

  const token = getBearerToken(request.headers.get('authorization'));
  if (!token) return errorResponse(401, 'AUTH_REQUIRED', requestId);

  let uid: string;
  try {
    ({ uid } = await verifyFirebaseIdToken(token));
  } catch (error) {
    if (!(error instanceof AuthError)) console.error(`[Genkit API][${requestId}] auth check failed:`, error);
    return errorResponse(401, 'AUTH_REQUIRED', requestId);
  }

  const rate = (IMAGE_FLOWS.has(flowName) ? imageLimiter : textLimiter)(uid);
  if (!rate.allowed) return errorResponse(429, 'RATE_LIMITED', requestId, rate.retryAfterSeconds);

  if (Number(request.headers.get('content-length') ?? '0') > MAX_BODY_BYTES) {
    return errorResponse(413, 'INVALID_INPUT', requestId);
  }
  let body: unknown;
  try {
    const raw = await request.text();
    if (Buffer.byteLength(raw, 'utf8') > MAX_BODY_BYTES) return errorResponse(413, 'INVALID_INPUT', requestId);
    body = JSON.parse(raw);
  } catch {
    return errorResponse(400, 'INVALID_INPUT', requestId);
  }

  const parsed = FLOW_CONTRACTS[flowName].input.safeParse(body);
  if (!parsed.success) {
    console.warn(`[Genkit API][${requestId}] invalid input for ${flowName}:`, parsed.error.issues.slice(0, 5));
    return errorResponse(400, 'INVALID_INPUT', requestId);
  }

  try {
    const flow = flows[flowName] as unknown as (
      input: unknown,
      options: { context: { auth: { uid: string } }; abortSignal: AbortSignal },
    ) => Promise<unknown>;
    const result = await flow(parsed.data, { context: { auth: { uid } }, abortSignal: request.signal });
    return NextResponse.json(result);
  } catch (error) {
    const mapped = toHttpError(error);
    if (request.signal.aborted) {
      console.warn(`[Genkit API][${requestId}] ${flowName} aborted by the client`);
    } else {
      console.error(`[Genkit API][${requestId}] ${flowName} failed (${mapped.code}):`, error);
    }
    return errorResponse(mapped.status, mapped.code, requestId, mapped.retryAfterSeconds);
  }
}
