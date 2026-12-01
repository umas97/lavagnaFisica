// Lint of the whole project (npm run lint). Types are checked by `npm run check`:
// here we look for logic errors and, above all, we enforce the boundary of src/fisica/ (SPEC §5.2, test 30).
import js from '@eslint/js';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';
import ts from 'typescript-eslint';

/** Browser globals the physics engine must never touch. */
const BROWSER_GLOBALS = [
  'window',
  'document',
  'navigator',
  'location',
  'history',
  'localStorage',
  'sessionStorage',
  'indexedDB',
  'requestAnimationFrame',
  'cancelAnimationFrame',
  'performance',
  'fetch',
  'XMLHttpRequest',
  'HTMLElement',
  'HTMLCanvasElement',
  'CanvasRenderingContext2D',
  'Element',
  'Node',
  'Event',
  'alert',
  'self',
];

export const FISICA_RULES = {
  'no-restricted-globals': [
    'error',
    ...BROWSER_GLOBALS.map((name) => ({
      name,
      message: 'src/fisica/ is pure: no DOM or browser APIs (SPEC §5.2).',
    })),
  ],
  'no-restricted-properties': [
    'error',
    {
      object: 'Math',
      property: 'random',
      message: 'The engine is deterministic: no Math.random in src/fisica/ (SPEC §5.2).',
    },
    {
      object: 'globalThis',
      message: 'src/fisica/ must not reach global objects (SPEC §5.2).',
    },
  ],
  'no-restricted-imports': [
    'error',
    {
      paths: ['react', 'react-dom', 'zustand', 'immer', 'katex', 'uplot'].map((name) => ({
        name,
        message: 'src/fisica/ depends on nothing else in the project (SPEC §5.2).',
      })),
      patterns: [
        {
          group: ['react/*', 'react-dom/*', 'virtual:*', '*.css'],
          message: 'src/fisica/ depends on nothing else in the project (SPEC §5.2).',
        },
        {
          // Any relative path that climbs out of src/fisica/ into another top-level folder of src/.
          regex:
            '^(\\.\\./)+(documento|stato|lavagna|ui|esercizi|formato|i18n|pwa|incorpora)(/|$)|^(\\.\\./){3,}',
          message: 'src/fisica/ must not import other parts of the app (SPEC §5.2).',
        },
      ],
    },
  ],
};

export default ts.config(
  {
    ignores: ['dist/', 'coverage/', 'playwright-report/', 'test-results/', '.wrangler/', 'node_modules/'],
  },
  js.configs.recommended,
  ...ts.configs.recommended,
  {
    languageOptions: { globals: { ...globals.browser } },
    rules: {
      // Variables starting with _ may be left unused on purpose
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_', caughtErrors: 'none' },
      ],
      eqeqeq: ['error', 'smart'],
      'no-var': 'error',
      'prefer-const': 'error',
    },
  },
  {
    files: ['src/**/*.{ts,tsx}'],
    plugins: { 'react-hooks': reactHooks },
    rules: reactHooks.configs.recommended.rules,
  },
  // The physics engine: pure TypeScript, testable in Node, movable to a Web Worker.
  {
    files: ['src/fisica/**/*.ts'],
    languageOptions: { globals: { ...globals.es2022 } },
    rules: FISICA_RULES,
  },
  // Node-side files: configs, build scripts, tests
  {
    files: ['*.config.{js,ts}', 'build/**', 'tests/**', 'public/compat.js'],
    languageOptions: { globals: { ...globals.node, ...globals.browser } },
  },
  // compat.js runs in old browsers too: plain ES5 script, no modules
  {
    files: ['public/compat.js'],
    languageOptions: { ecmaVersion: 5, sourceType: 'script' },
    rules: { 'no-var': 'off' },
  },
);
