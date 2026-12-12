// Плоский конфиг ESLint: Node для backend, браузер для frontend.
import js from '@eslint/js';
import globals from 'globals';

export default [
  {
    name: 'chaos-organizer/ignores',
    ignores: ['dist/**'],
  },
  js.configs.recommended,
  {
    name: 'chaos-organizer/backend',
    files: ['backend/**/*.js'],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'commonjs',
      globals: { ...globals.node },
    },
  },

  {
    name: 'chaos-organizer/frontend',
    files: ['frontend/**/*.js'],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      globals: { ...globals.browser },
    },
  },

  {
    name: 'chaos-organizer/rules',
    rules: {
      // Аргументы с _ можно не использовать.
      'no-unused-vars': ['warn', { argsIgnorePattern: '^_' }],
      'no-console': 'off',
    },
  },
];
