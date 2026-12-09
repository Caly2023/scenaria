import { defineConfig } from 'vitest/config';
import { fileURLToPath } from 'node:url';

export default defineConfig({
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  test: {
    // Firestore rules tests need the emulator: run them with `npm run test:rules`.
    exclude: ['**/node_modules/**', '**/.next/**', ...(process.env.FIRESTORE_EMULATOR_HOST ? [] : ['tests/firestore-rules/**'])],
  },
});
