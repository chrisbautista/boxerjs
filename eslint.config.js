import js from '@eslint/js';
import stylistic from '@stylistic/eslint-plugin';
import globals from 'globals';

export default [
  { ignores: ['dist/', 'dist-demo/', 'demo/public/', 'test-results/', 'playwright-report/'] },
  js.configs.recommended,
  stylistic.configs.customize({ semi: true, arrowParens: true, braceStyle: '1tbs' }),
  {
    rules: {
      'curly': ['error', 'multi-line'],
      'eqeqeq': 'error',
      'no-var': 'error',
      'prefer-const': 'error',
      '@stylistic/max-len': ['error', { code: 110, ignoreStrings: true, ignoreTemplateLiterals: true }],
    },
  },
  { files: ['src/**', 'demo/**'], languageOptions: { globals: globals.browser } },
  { files: ['tests/**', '*.config.js'], languageOptions: { globals: { ...globals.node, ...globals.browser } } },
];
