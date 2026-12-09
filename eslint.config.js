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
  globalIgnores(['.next/**', 'out/**', 'build/**', 'coverage/**', 'next-env.d.ts']),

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

  // TEMPORARY: rules that still fail on the pre-rewrite code (hit counts on 5595bf6).
  // Flip each back to 'error' (delete its line) once `npx eslint .` reports 0 hits for it.
  {
    files: ['src/**/*.{ts,tsx}'],
    rules: {
      '@typescript-eslint/no-unnecessary-type-assertion': 'warn', // 40, autofixable
      '@typescript-eslint/require-await': 'warn', // 25
      '@typescript-eslint/no-floating-promises': 'warn', // 19
      '@typescript-eslint/no-unsafe-member-access': 'warn', // 16
      '@typescript-eslint/no-base-to-string': 'warn', // 13
      'react/no-unescaped-entities': 'warn', // 13 (French apostrophes in JSX text)
      '@typescript-eslint/no-unsafe-assignment': 'warn', // 12
      '@typescript-eslint/restrict-template-expressions': 'warn', // 11
      '@typescript-eslint/no-misused-promises': ['warn', { checksVoidReturn: { attributes: false } }], // 5
      '@typescript-eslint/no-unsafe-return': 'warn', // 4
      '@typescript-eslint/no-unsafe-argument': 'warn', // 4
      '@typescript-eslint/no-redundant-type-constituents': 'warn', // 4
      '@typescript-eslint/unbound-method': 'warn', // 3
      '@typescript-eslint/restrict-plus-operands': 'warn', // 1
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
]);
