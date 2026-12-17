// @ts-check
const eslint = require('@eslint/js');
const tseslint = require('typescript-eslint');
const { FlatCompat } = require('@eslint/eslintrc');

const compat = new FlatCompat({ baseDirectory: __dirname });

module.exports = tseslint.config(
  {
    ignores: ['dist/**', 'node_modules/**', '.angular/**', 'coverage/**']
  },
  eslint.configs.recommended,
  ...tseslint.configs.recommended,
  // Angular eslintrc-style configs converted to flat config
  ...compat.extends('plugin:@angular-eslint/recommended'),
  {
    files: ['**/*.ts'],
    rules: {
      '@angular-eslint/directive-selector': ['error', { type: 'attribute', prefix: 'app', style: 'camelCase' }],
      '@angular-eslint/component-selector': ['error', { type: 'element', prefix: 'app', style: 'kebab-case' }],
      // El patrón `const { omit, ...rest }` se usa para excluir campos del payload.
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_', ignoreRestSiblings: true }
      ],
      // intentional: safeReturnUrl valida URLs con caracteres de control.
      'no-control-regex': 'off'
    }
  },
  ...compat.extends('plugin:@angular-eslint/template/process-inline-templates'),
  {
    files: ['**/*.html'],
    ...compat.extends('plugin:@angular-eslint/template/recommended')[0],
    rules: {}
  }
);
