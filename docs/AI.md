# AI layer

Genkit 1.45 with the Google AI plugin, run on the server only (Next.js route
`/api/genkit/[flowName]`). The browser never sees an API key, a prompt or Genkit.

## Architecture

```
UI hooks / agents ──> geminiService (façade) ──> callFlow() (src/services/ai/client.ts)
                                                   │  POST /api/genkit/<flow>, Firebase ID token
                                                   ▼
route.ts: auth → rate limit → body size → FLOW_CONTRACTS[flow].input.safeParse → flow → toHttpError
                                                   ▼
flows/ (one per task) ──> ai.generate({ ...pick(tier, level), system, prompt, output: { schema } })
```

| Path | Runtime | Role |
|---|---|---|
| `src/lib/genkit.ts` | server | Genkit instance, model chains, `pick()`, image flag |
| `src/lib/server/**` | server | auth, rate limit, media allowlist, `toHttpError` |
| `src/app/api/genkit/[flowName]/route.ts` | server | the only AI endpoint |
| `src/services/ai/server/contracts.ts` | server | zod schemas of every flow input/output (`FLOW_CONTRACTS`) |
| `src/services/ai/server/toolSchemas.ts` | server | Script Doctor tool declarations (single list) |
| `src/services/ai/prompts/**` | server | static system prompts and user-turn builders |
| `src/services/ai/flows/**` | server | the flows |
| `src/services/ai/client.ts`, `discovery.ts`, `errors.ts` | browser | typed calls, `AiError` |
| `src/services/geminiService.ts`, `src/agents/**`, `src/services/script-doctor/**` | browser | façade, stage agents, Script Doctor loop and tool handlers |

Server-only files start with `import 'server-only'`. Browser code imports
contract **types** only (`import type … from '@/services/ai/server/contracts'`).

## Flows

| Flow | Chain | Thinking | Output |
|---|---|---|---|
| `stageInsight` | fast | LOW | `StageInsight` |
| `rewriteText` | fast | LOW | text |
| `developLocation` | fast | LOW | text |
| `developCharacter` | creative | MEDIUM | `DeepCharacter` |
| `projectBrief`, `storyBible` | creative | MEDIUM | `ProjectBrief`, `StoryBible` |
| `treatment`, `sequences`, `dialogueScenes` | creative | MEDIUM | `SequenceItem[]` |
| `technicalBreakdown` (1-4 scenes per call) | creative | LOW | `Shot[][]` |
| `scriptDoctor` | agent | from complexity: LOW / MEDIUM / HIGH | `{ message, invalidToolRequests }` |
| `discoveryChat` | agent | MEDIUM | `{ text, extracted, questions }` |
| `characterImage` | image (paid) | n/a | image data URLs |

## Model chains

Free-tier quotas are per model, so each chain falls back to the next model on
quota or availability errors (`@genkit-ai/middleware` `fallback`). The server
retries once only on 5xx-type errors, never on 429; the client never retries
model errors (one retry on a network error or a 503).

- `fast`: gemini-3.5-flash-lite → gemini-3.1-flash-lite → primary
- `creative`: primary → gemini-3.8-flash → gemini-3.6-flash → gemini-3.5-flash-lite
- `agent`: primary → gemini-3.8-flash → gemini-3.6-flash
- `image`: gemini-nano-banana-2.1 → gemini-3.1-flash-lite-image (paid only)

The primary is `GEMINI_PRIMARY_MODEL` (default `gemini-4-hydrogen`).
No temperature overrides and no output token caps.

## Environment variables (server)

| Variable | Meaning |
|---|---|
| `GEMINI_API_KEY` | Gemini key (`GOOGLE_API_KEY` / `GOOGLE_GENAI_API_KEY` also work) |
| `NEXT_PUBLIC_GEMINI_API_KEY` | temporary fallback, used only when none of the above is set; logs a warning. Rename it. |
| `GEMINI_PRIMARY_MODEL` | first model of the creative and agent chains |
| `GEMINI_IMAGE_GENERATION=enabled` | turns image generation on (needs billing); otherwise `characterImage` fails with `IMAGE_REQUIRES_BILLING` before any model call |

The app builds and starts without a key; the key is checked at the first model call.

## Error codes

The route answers `{ code, error, requestId }`; the client throws `AiError`
(`src/services/ai/errors.ts`) and the UI shows `t(aiErrorKey(e))`.

| HTTP | `code` | When |
|---|---|---|
| 400 / 413 | `INVALID_INPUT` | body is not valid JSON, too large, or fails the flow contract |
| 401 | `AUTH_REQUIRED` | missing or invalid Firebase ID token |
| 429 + Retry-After | `RATE_LIMITED` | per-user route limit (30/min text, 10/min images) |
| 429 + Retry-After | `AI_QUOTA` | every model of the chain is out of quota |
| 503 | `AI_UNAVAILABLE` | model unavailable or timed out |
| 422 | `AI_BLOCKED` | blocked by safety filters |
| 403 | `IMAGE_REQUIRES_BILLING` | image generation off, or a free key on an image model |
| 502 | `AI_BAD_OUTPUT` | model output failed its schema (input was valid) |
| 500 | `AI_ERROR` | anything else |
| (client) | `NETWORK` | fetch failed |

Upstream messages are logged server-side with the request id and never returned.

## Stage generation

`generateStage()` (`src/services/orchestration/stageGeneration.ts`) is the only
way to generate a stage: it generates first and replaces second (a failure never
deletes content) and runs one generation per `projectId:stage` at a time.
Agents throw on failure; `evaluate()` falls back to a neutral analysis.
Evaluations persist analysis only (`persistAgentOutput(..., { analysisOnly })`).

## Network resilience (jobs)

Every text flow is sent as a **job**: the browser picks a UUID and sends it in
`X-AI-Job-Id` (`callFlow`, src/services/ai/client.ts). The route then

- runs the flow on its own time limit, not the connection's (closing the app,
  locking the phone or losing the network does not stop it), kept alive with
  Next `after` (waitUntil on Vercel);
- saves the outcome to `users/{uid}/aiJobs/{jobId}` (JSON text or error code,
  `expiresAt` one day later) through the Firestore REST API **with the user's
  own ID token**, so `firestore.rules` apply and no service account is needed
  (src/lib/server/aiJobs.ts).

The caller itself is shared with the mobile app (`src/shared/flowCaller.ts`,
platform pieces injected): the browser (src/services/ai/jobs.ts) takes whichever comes first: the HTTP
answer or the saved copy (an `onSnapshot` listener). Then:

| Situation | What happens |
|---|---|
| offline when sending | the request waits for the `online` event (`onWaiting('offline')`), then leaves |
| connection lost mid-answer | waits for the saved copy until the server's deadline (125 s after sending, background time included), then asks once more with the same job id (`onWaiting('reconnecting')`) |
| app closed while waiting | the discovery session keeps `pendingJobId` (localStorage; in the mobile app, SQLite, where the Script Doctor keeps its `jobId` too); on return `callFlow({ jobId, resume: true })` reads the saved answer first |
| rules not deployed / signed out | jobs are skipped silently: plain HTTP with one resend |

The used copy is deleted by the app. Images (`characterImage`) are not jobs
(too large). Firestore keeps the job documents of answers that nobody came
back for: the TTL policy on the `aiJobs` collection group, field `expiresAt`,
deletes them; it is kept by the Deploy Firestore rules workflow, which also
publishes `firestore.rules`.

On-demand modules are loaded once when the service worker is ready
(src/lib/offlineWarmup.ts), so the Script Doctor and generation also work
after an offline start.

## Discovery questionnaire

`discoveryChat` offers the model two tools, both returned without running
(`returnToolRequests`): `extractProjectData` (end of discovery) and
`askQuestions` (1-5 questions, each with 2-4 short proposals). The flow
normalizes the questionnaire (`normalizeQuestions`: trims, dedupes, caps) and
drops it once the concept is extracted; a bad questionnaire only means no
questions. When questions come back, the reply text is a short introduction.
The client stores them on the assistant message and sends them back with that
turn (`messages[].questions`), so the model sees what it asked. The answers
come back as one Markdown user message (`buildAnswersMessage` in
`src/lib/questionnaire.ts`). Sessions saved before have no `questions` and
still work. The input's optional `language` (`fr` | `en`, French by default)
is the interface language: the assistant answers, asks and proposes in it.

The Script Doctor has the same questionnaire through its client-side tool
`ask_questions` (same `QuestionSchema`): the handler stores the questions on
the answer being written; the sheet (`components/ui/QuestionnaireSheet.tsx`)
and the answers message are shared with discovery.

## Script Doctor

The browser runs the loop (`src/services/script-doctor/agent.ts`) because tools
write to Firestore with the user's credentials. The server declares the tools
once, returns tool requests without running them, and validates their
arguments. Sensitive tools (`SENSITIVE_TOOLS` in `useScriptDoctor.ts`) wait for
approval; on cancel or a new message every pending request is answered, so the
history sent back is always valid. Turns are stored exactly as returned (thought
signatures included). Project context is sent as the first user turn, inside
`<project_context>` tags; system prompts are static.

## Adding a flow

1. Add `input` and `output` schemas to `FLOW_CONTRACTS` in `server/contracts.ts`.
2. Add the prompt (static system text plus a user-turn builder) under `prompts/`.
3. Define the flow under `flows/` with `ai.defineFlow`, using `generateObject`
   or `generateText` from `flows/shared.ts` (pick a chain and thinking level,
   pass `abortSignal`), and add it to `flows/index.ts`.
4. Call it from the browser with `callFlow('<name>', input)`, or add a method
   to `geminiService`.
5. Tests: no test may reach the network; stub `fetch` (see
   `src/lib/__tests__/genkit.test.ts`).
