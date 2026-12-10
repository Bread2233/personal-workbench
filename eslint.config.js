const { defineConfig } = require('eslint/config');

const nodeGlobals = {
  require: 'readonly',
  module: 'readonly',
  process: 'readonly',
  __dirname: 'readonly',
  console: 'readonly',
  fetch: 'readonly',
  Buffer: 'readonly',
  AbortController: 'readonly',
  URL: 'readonly',
  setTimeout: 'readonly',
  clearTimeout: 'readonly',
  setInterval: 'readonly',
  clearInterval: 'readonly',
};

const sharedRules = {
  'no-unused-vars': ['warn', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
  'no-undef': 'error',
  'no-constant-condition': ['error', { checkLoops: false }],
  'no-dupe-keys': 'error',
  'no-extra-semi': 'error',
  'no-multi-spaces': 'warn',
  'no-trailing-spaces': 'warn',
  'eol-last': ['warn', 'always'],
  'no-console': 'off',
};

module.exports = defineConfig([
  {
    files: [
      'src/main/**/*.js',
      'src/preload/**/*.js',
      'src/db/**/*.js',
      'test/**/*.js',
      'scripts/**/*.js',
    ],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: 'commonjs',
      globals: nodeGlobals,
    },
    rules: sharedRules,
  },
  {
    files: ['src/renderer/**/*.js'],
    ignores: ['src/renderer/lib/**'],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: 'script',
      globals: {
        window: 'readonly',
        document: 'readonly',
        localStorage: 'readonly',
        confirm: 'readonly',
        alert: 'readonly',
        fetch: 'readonly',
        DOMPurify: 'readonly',
        marked: 'readonly',
        console: 'readonly',
        AbortController: 'readonly',
        setTimeout: 'readonly',
        clearTimeout: 'readonly',
        setInterval: 'readonly',
        clearInterval: 'readonly',
      },
    },
    rules: sharedRules,
  },
]);
