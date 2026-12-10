import 'server-only';
import { after } from 'next/server';
import firebaseConfig from '../../../firebase-applet-config.json';
import type { AiErrorCode } from '@/services/ai/errors';

/**
 * AI JOBS — answers that survive the user leaving the app.
 *
 * When the browser sends `X-AI-Job-Id`, the route finishes the flow even if
 * the connection drops (the phone locks, the app goes to the background, the
 * network cuts), then stores the outcome in Firestore at
 * `users/{uid}/aiJobs/{jobId}`. The app reads it back when it returns
 * (src/services/ai/jobs.ts). The write uses the user's own ID token through
 * the Firestore REST API, so the security rules apply and no service account
 * is needed.
 */

/** Client-generated ids: a UUID, nothing else. */
const JOB_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function readJobId(header: string | null): string | null {
  return header && JOB_ID.test(header) ? header.toLowerCase() : null;
}

/** Firestore documents are limited to 1 MiB: bigger outputs are only returned over HTTP. */
export const MAX_JOB_OUTPUT_BYTES = 900_000;

/** How long a stored answer is useful (a Firestore TTL policy on `expiresAt` deletes it after). */
const JOB_TTL_MS = 24 * 60 * 60 * 1000;

export type JobOutcome = { status: 'done'; output: unknown } | { status: 'error'; code: AiErrorCode };

function documentUrl(uid: string, jobId: string): string {
  const path = `projects/${firebaseConfig.projectId}/databases/${firebaseConfig.firestoreDatabaseId}/documents/users/${uid}/aiJobs/${jobId}`;
  const emulator = process.env.FIRESTORE_EMULATOR_HOST || (process.env.NEXT_PUBLIC_FIREBASE_EMULATORS === 'true' ? '127.0.0.1:8080' : '');
  return emulator ? `http://${emulator}/v1/${path}` : `https://firestore.googleapis.com/v1/${path}`;
}

/** The Firestore REST shape of a job document (strings and timestamps only). */
export function jobFields(flow: string, outcome: JobOutcome, now = Date.now()): Record<string, unknown> | null {
  const fields: Record<string, unknown> = {
    flow: { stringValue: flow },
    status: { stringValue: outcome.status },
    createdAt: { timestampValue: new Date(now).toISOString() },
    expiresAt: { timestampValue: new Date(now + JOB_TTL_MS).toISOString() },
  };
  if (outcome.status === 'done') {
    // Stored as JSON text: Firestore refuses nested arrays (shot lists are arrays of arrays).
    const output = JSON.stringify(outcome.output ?? null);
    if (Buffer.byteLength(output, 'utf8') > MAX_JOB_OUTPUT_BYTES) return null;
    fields.output = { stringValue: output };
  } else {
    fields.code = { stringValue: outcome.code };
  }
  return fields;
}

/** Stores the outcome of a job. Never throws: the HTTP answer stays the main path. */
export async function saveJob(
  job: { uid: string; token: string; jobId: string; flow: string; requestId: string },
  outcome: JobOutcome,
  fetchImpl: typeof fetch = fetch,
): Promise<boolean> {
  const fields = jobFields(job.flow, outcome);
  if (!fields) {
    console.warn(`[Genkit API][${job.requestId}] ${job.flow}: output too large to keep as a job`);
    return false;
  }
  try {
    const response = await fetchImpl(documentUrl(job.uid, job.jobId), {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${job.token}` },
      body: JSON.stringify({ fields }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) {
      console.warn(`[Genkit API][${job.requestId}] ${job.flow}: job not saved (HTTP ${response.status})`);
      return false;
    }
    return true;
  } catch (error) {
    console.warn(`[Genkit API][${job.requestId}] ${job.flow}: job not saved:`, error);
    return false;
  }
}

/**
 * Keeps the function alive until `work` settles, even once the response is
 * sent or the client is gone (Next `after`, i.e. waitUntil on Vercel). Outside
 * a request (unit tests) there is nothing to extend.
 */
export function keepAlive(work: Promise<unknown>): void {
  try {
    after(() => work.then(() => undefined, () => undefined));
  } catch {
    // Not in a request scope.
  }
}
