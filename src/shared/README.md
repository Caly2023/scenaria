# Shared code (web + mobile)

Plain TypeScript used by the web app (`src/`) and the mobile app (`mobile/`).

Rules, checked by `mobile/tsconfig.json` (which compiles only this folder from the web side):

- no runtime dependency: no React, no Firebase, no Next, no DOM globals, no `@/` alias;
- imports between these files are relative; nothing outside this folder is imported;
- types that mirror the server contracts live in `api.ts`, and
  `__tests__/contracts.test.ts` fails the web typecheck if they drift from the zod contracts.

Platform code (Firestore, `fetch` with the auth token, network status) is injected
(`createFlowCaller`, `runDoctorLoop`).
