import js from '@eslint/js';
import globals from 'globals';
import tseslint from 'typescript-eslint';
import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTs from 'eslint-config-next/typescript';
import { defineConfig, globalIgnores } from 'eslint/config';

/**
 * Server-only code: the Genkit instance, the API route, the flows and their helpers.
 * Only these files (and tests) may import the modules in SERVER_MODULES.
 */
const SERVER_FILES = [
  'src/lib/genkit.ts',
  'src/lib/server/**',
  'src/app/api/**',
  'src/services/ai/flows.ts',
  'src/services/ai/flows/**',
  'src/services/ai/schemas.ts',
  'src/services/ai/server/**',
];

const TEST_FILES = ['src/**/__tests__/**', 'src/**/*.test.{ts,tsx}', 'tests/**'];

/** Genkit 1.x validates flow input with its own zod 3: a direct zod (v4) import silently disables validation. */
const NO_ZOD = {
  name: 'zod',
  message: "Use `import { z } from 'genkit'`: Genkit 1.x needs its own zod 3 instance.",
  allowTypeImports: false,
};

/** Modules that hold the Gemini key or run on the server only (type-only imports are fine). */
const SERVER_MODULES = {
  group: [
    'genkit',
    'genkit/*',
    '@genkit-ai/*',
    '@/lib/genkit',
    '**/lib/genkit',
    '@/lib/server/*',
    '**/lib/server/*',
    '@/services/ai/flows',
    '@/services/ai/flows/*',
    '**/services/ai/flows',
    '**/services/ai/flows/*',
    '@/services/ai/schemas',
    '**/services/ai/schemas',
    '@/services/ai/server/*',
    '**/services/ai/server/*',
  ],
  message: 'Server-only module: client code calls the AI through /api/genkit/[flowName] (src/services/ai).',
  allowTypeImports: true,
};

export default defineConfig([
  // mobile/ is the Expo app: its own package, lint and tests (mobile/eslint.config.js).
  globalIgnores(['.next/**', 'out/**', 'build/**', 'coverage/**', 'next-env.d.ts', 'mobile/**']),

  // Must come before the Next presets, or the base no-unused-vars also fires on TS files.
  js.configs.recommended,
  ...nextVitals,
  ...nextTs,

  {
    files: ['**/*.{ts,tsx}'],
    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_', caughtErrorsIgnorePattern: '^_' },
      ],
      '@typescript-eslint/no-unused-expressions': 'error',
    },
  },

  // Type-aware rules on the application code.
  {
    files: ['src/**/*.{ts,tsx}'],
    extends: [tseslint.configs.recommendedTypeCheckedOnly],
    languageOptions: {
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
    rules: {
      '@typescript-eslint/no-misused-promises': ['error', { checksVoidReturn: { attributes: false } }],
      '@typescript-eslint/consistent-type-imports': [
        'warn',
        { prefer: 'type-imports', fixStyle: 'inline-type-imports' },
      ],
      'no-console': ['warn', { allow: ['warn', 'error'] }],
    },
  },

  // Deliberate exceptions.
  {
    files: ['src/**/*.{ts,tsx}'],
    rules: {
      // Async functions without await are common here (handlers typed as returning a Promise).
      '@typescript-eslint/require-await': 'off',
      // Images are user uploads, data URLs and Cloudinary assets: next/image brings nothing to this client-only app.
      '@next/next/no-img-element': 'off',
      // Several assertions sit on generic calls (structural sharing, useEvent); keep them visible, not blocking.
      '@typescript-eslint/no-unnecessary-type-assertion': 'warn',
      '@typescript-eslint/no-misused-promises': ['error', { checksVoidReturn: { attributes: false } }],
    },
  },
  {
    // Tests poke at mocks and JSON bodies: the unsafe-any family only adds noise there.
    files: ['src/**/*.test.{ts,tsx}', 'src/**/__tests__/**', 'tests/**'],
    rules: {
      '@typescript-eslint/no-unsafe-assignment': 'off',
      '@typescript-eslint/no-unsafe-member-access': 'off',
      '@typescript-eslint/no-unsafe-return': 'off',
      '@typescript-eslint/no-unsafe-argument': 'off',
      '@typescript-eslint/no-base-to-string': 'off',
      '@typescript-eslint/no-floating-promises': 'off',
      '@typescript-eslint/consistent-type-imports': 'off',
    },
  },

  // Import boundaries. Flat config replaces a rule's options per file, so the client block repeats the zod entry.
  {
    files: ['src/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': 'off',
      '@typescript-eslint/no-restricted-imports': ['error', { paths: [NO_ZOD] }],
    },
  },
  {
    files: ['src/**/*.{ts,tsx}'],
    ignores: [...SERVER_FILES, ...TEST_FILES],
    rules: {
      '@typescript-eslint/no-restricted-imports': ['error', { paths: [NO_ZOD], patterns: [SERVER_MODULES] }],
    },
  },

  { files: ['public/sw.js'], languageOptions: { globals: { ...globals.serviceworker } } },
  { files: ['*.config.{js,mjs,ts}', 'tests/**'], languageOptions: { globals: { ...globals.node } } },

  // Code shared with the mobile app: plain TypeScript, imports only its own files (src/shared/README.md).
  {
    files: ['src/shared/**/*.ts'],
    ignores: ['src/shared/__tests__/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        { patterns: [{ regex: '^(?!\\./)', message: 'src/shared is used by the mobile app too: import only ./ files from src/shared.' }] },
      ],
    },
  },
]);
