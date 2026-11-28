import { createRequire } from 'node:module';

const require = createRequire(new URL('./frontend/package.json', import.meta.url));
const js = require('@eslint/js');
const jsxA11y = require('eslint-plugin-jsx-a11y');
const reactHooks = require('eslint-plugin-react-hooks');
const globals = require('globals');
const tseslint = require('typescript-eslint');

export default tseslint.config(
  { ignores: ['**/dist/**', '**/coverage/**', '**/node_modules/**', '**/*.d.ts'] },
  {
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    files: ['frontend/src/**/*.{ts,tsx}', 'shared/**/*.ts', 'netlify/**/*.ts'],
    languageOptions: {
      ecmaVersion: 2020,
      globals: { ...globals.browser, ...globals.node },
    },
    plugins: {
      'react-hooks': reactHooks,
      'jsx-a11y': jsxA11y,
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
      ...jsxA11y.configs.recommended.rules,
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/consistent-type-imports': 'error',
      'no-console': 'error',
      complexity: ['error', 8],
      'max-depth': ['error', 3],
      'max-lines-per-function': [
        'error',
        { max: 55, skipBlankLines: true, skipComments: true },
      ],
    },
  },
  {
    files: ['frontend/src/__tests__/**/*.{ts,tsx}'],
    rules: {
      'max-lines-per-function': 'off',
    },
  },
);
