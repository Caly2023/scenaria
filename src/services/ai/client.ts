import type { FlowInput, FlowName, FlowOutput } from './server/contracts';
import { AiError } from './errors';
import { getAuthHeaders, NotSignedInError } from './authHeaders';
import * as jobs from './jobs';
import { createFlowCaller } from '../../shared/flowCaller';

export { JOB_DEADLINE_MS, type CallFlowOptions, type FlowWaiting } from '../../shared/flowCaller';

type WebFlows = { [K in FlowName]: { input: FlowInput<K>; output: FlowOutput<K> } };

/**
 * Calls a server flow from the browser: the shared resilient caller
 * (src/shared/flowCaller.ts) with the browser's pieces. Typed by the flow
 * contracts (types only: no schema code reaches the browser). Throws `AiError`.
 */
export const callFlow = createFlowCaller<WebFlows>({
  endpoint: (name) => `/api/genkit/${name}`,
  getAuthHeaders: async () => {
    try {
      return await getAuthHeaders();
    } catch (error) {
      if (error instanceof NotSignedInError) throw new AiError('AUTH_REQUIRED', error.message, { status: 401, cause: error });
      throw error;
    }
  },
  // Imported up front (not lazily): it must be there when the network is not.
  jobs: {
    watch: (jobId, signal) => jobs.watchJob(jobId, signal),
    read: (jobId) => jobs.readJob(jobId),
    discard: (jobId) => jobs.discardJob(jobId),
  },
  network: {
    isOffline: () => typeof navigator !== 'undefined' && navigator.onLine === false,
    waitUntilOnline: (signal) =>
      new Promise<void>((resolve) => {
        const done = () => {
          window.removeEventListener('online', done);
          signal?.removeEventListener('abort', done);
          resolve();
        };
        window.addEventListener('online', done);
        signal?.addEventListener('abort', done, { once: true });
      }),
  },
  newJobId: () => crypto.randomUUID(),
  // Images are too large to keep as a job: they are only answered over HTTP.
  notDurable: new Set<FlowName>(['characterImage']),
});
