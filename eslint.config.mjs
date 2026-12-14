import js from '@eslint/js';
import tseslint from 'typescript-eslint';

const CORE_FORBIDDEN_IMPORTS = [
  { name: 'node:fs', message: 'packages/core must be pure (no node:fs I/O)' },
  { name: 'node:http', message: 'packages/core must be pure (no node:http)' },
  { name: 'node:https', message: 'packages/core must be pure (no node:https)' },
  { name: 'node:crypto', message: 'packages/core must be pure (no node:crypto)' },
  { name: 'node:path', message: 'packages/core must be pure (no node:path)' },
  { name: 'node:os', message: 'packages/core must be pure (no node:os)' },
  { name: 'node:process', message: 'packages/core must be pure (no node:process)' },
  { name: 'fs', message: 'packages/core must be pure (no fs)' },
  { name: 'http', message: 'packages/core must be pure (no http)' },
  { name: 'https', message: 'packages/core must be pure (no https)' },
  { name: 'crypto', message: 'packages/core must be pure (no crypto)' },
  { name: 'pg', message: 'packages/core must not depend on pg' },
  { name: '@electric-sql/pglite', message: 'packages/core must not depend on pglite' },
  { name: 'drizzle-orm', message: 'packages/core must not depend on drizzle-orm' },
  { name: 'fastify', message: 'packages/core must not depend on fastify' },
  { name: 'croner', message: 'packages/core must not depend on croner' }
];

const CORE_FORBIDDEN_PATTERNS = [
  {
    name: 'node:*',
    message: 'packages/core must not import any node:* built-in modules'
  }
];

const CORE_HOST_TZ_METHODS = [
  'getHours',
  'getMinutes',
  'getSeconds',
  'getMilliseconds',
  'getDate',
  'getDay',
  'getMonth',
  'getFullYear',
  'setHours',
  'setMinutes',
  'setSeconds',
  'setMilliseconds',
  'setDate',
  'setMonth',
  'setFullYear',
  'toLocaleDateString',
  'toLocaleTimeString',
  'toLocaleString'
];

export default tseslint.config(
  {
    ignores: ['**/dist/**', '**/node_modules/**', '**/coverage/**', '**/.data/**']
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    rules: {
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }
      ],
      '@typescript-eslint/no-explicit-any': 'error'
    }
  },
  {
    files: ['packages/core/src/**/*.ts'],
    ignores: ['packages/core/src/__tests__/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: CORE_FORBIDDEN_IMPORTS,
          patterns: CORE_FORBIDDEN_PATTERNS
        }
      ],
      'no-restricted-syntax': [
        'error',
        {
          selector: 'CallExpression[callee.object.name="Date"][callee.property.name="now"]',
          message: 'Date.now() is forbidden in packages/core (P-01: Zero Wall-Clock)'
        },
        {
          selector: 'CallExpression[callee.object.name="Math"][callee.property.name="random"]',
          message: 'Math.random() is forbidden in packages/core (P-02: Zero Randomness)'
        },
        {
          selector: 'CallExpression[callee.object.name="performance"][callee.property.name="now"]',
          message: 'performance.now() is forbidden in packages/core (P-01: Zero Wall-Clock)'
        },
        {
          selector: 'NewExpression[callee.name="Date"][arguments.length=0]',
          message: 'new Date() without arguments is forbidden in packages/core (P-01: Zero Wall-Clock)'
        },
        {
          selector: 'MemberExpression[object.name="process"][property.name="env"]',
          message: 'process.env is forbidden in packages/core'
        },
        ...CORE_HOST_TZ_METHODS.map((method) => ({
          selector: `CallExpression[callee.property.name="${method}"]`,
          message: `Host-timezone Date method .${method}() is forbidden in packages/core; use UTC methods (P-03)`
        }))
      ]
    }
  }
);
