import { NextRequest, NextResponse } from 'next/server';
import { flows, FlowName } from '@/services/ai/flows';
import { AuthError, getBearerToken, verifyFirebaseIdToken } from '@/lib/server/auth';
import { createRateLimiter } from '@/lib/server/rateLimit';
import { MAX_BODY_BYTES } from '@/lib/server/requestGuards';

// Vercel/Genkit streaming requires Node runtime and a longer max duration.
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 120;

// Per-user limits (per function instance, see rateLimit.ts).
const textLimiter = createRateLimiter(30, 60_000);
const imageLimiter = createRateLimiter(10, 60_000);
const IMAGE_FLOWS: ReadonlySet<string> = new Set(['generateCharacterImage']);

function jsonError(status: number, error: string, requestId: string, headers?: HeadersInit) {
  return NextResponse.json({ error, requestId }, { status, headers });
}

function isFlowName(name: string): name is FlowName {
  return Object.prototype.hasOwnProperty.call(flows, name);
}

/** Genkit raises INVALID_ARGUMENT when the input does not match the flow's schema. */
function isInvalidArgument(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    (error as { status?: unknown }).status === 'INVALID_ARGUMENT'
  );
}

/**
 * GENKIT API ROUTE
 * Dispatches authenticated requests to the matching Genkit flow.
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ flowName: string }> }
) {
  const requestId = Math.random().toString(36).substring(2, 10);
  const { flowName } = await params;

  if (!isFlowName(flowName)) {
    return jsonError(404, `Flow "${flowName}" not found`, requestId);
  }

  // 1. Authentication: only signed-in Firebase users may call the AI.
  const token = getBearerToken(request.headers.get('authorization'));
  if (!token) {
    return jsonError(401, 'Authentication required', requestId);
  }

  let uid: string;
  try {
    ({ uid } = await verifyFirebaseIdToken(token));
  } catch (error) {
    const message = error instanceof AuthError ? error.message : 'Authentication failed';
    return jsonError(401, message, requestId);
  }

  // 2. Rate limiting per user.
  const limiter = IMAGE_FLOWS.has(flowName) ? imageLimiter : textLimiter;
  const rate = limiter(uid);
  if (!rate.allowed) {
    return jsonError(429, 'Too many requests, rate limit exceeded. Please retry shortly.', requestId, {
      'Retry-After': String(rate.retryAfterSeconds),
    });
  }

  // 3. Body size and JSON parsing.
  const declaredLength = Number(request.headers.get('content-length') ?? '0');
  if (declaredLength > MAX_BODY_BYTES) {
    return jsonError(413, 'Request body too large', requestId);
  }

  let body: unknown;
  try {
    const raw = await request.text();
    if (Buffer.byteLength(raw, 'utf8') > MAX_BODY_BYTES) {
      return jsonError(413, 'Request body too large', requestId);
    }
    body = JSON.parse(raw);
  } catch {
    return jsonError(400, 'Invalid JSON body', requestId);
  }

  // 4. Run the flow. Genkit validates the input against the flow's schema.
  try {
    console.log(`[Genkit API][${requestId}] ${flowName} called by ${uid}`);
    const flow = flows[flowName] as (input: unknown) => Promise<unknown>;
    const result = await flow(body);
    return NextResponse.json(result);
  } catch (error: unknown) {
    if (isInvalidArgument(error)) {
      console.warn(`[Genkit API][${requestId}] Invalid input for ${flowName}`);
      return jsonError(400, 'Invalid request for this flow', requestId);
    }

    console.error(`[Genkit API][${requestId}] Error in flow ${flowName}:`, error);

    // The message is kept because the client uses it to detect quota errors
    // and retry; stack traces and request bodies never leave the server.
    const errorMessage = error instanceof Error ? error.message : 'Internal Server Error';
    return jsonError(500, errorMessage, requestId);
  }
}
