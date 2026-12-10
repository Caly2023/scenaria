import { defineConfig } from 'vitest/config';
import { fileURLToPath } from 'node:url';

export default defineConfig({
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
      // `server-only` throws outside a React Server environment; tests import server modules directly.
      'server-only': fileURLToPath(new URL('./tests/stubs/server-only.ts', import.meta.url)),
    },
  },
  test: {
    restoreMocks: true,
    unstubGlobals: true,
    unstubEnvs: true,
    projects: [
      {
        extends: true,
        test: { name: 'unit', include: ['src/**/*.test.{ts,tsx}', 'tests/sw/**/*.test.ts'], environment: 'node' },
      },
      // Needs the Firestore emulator: `npm run test:rules`.
      { extends: true, test: { name: 'rules', include: ['tests/firestore-rules/**/*.test.ts'] } },
    ],
    coverage: { provider: 'v8', include: ['src/**'], exclude: ['src/locales/**', 'src/**/__tests__/**'] },
  },
});
