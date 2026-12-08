// Regras do ESLint: apontam erros reais no JavaScript enquanto você digita (com a extensão ESLint + Error Lens).
import js from '@eslint/js';
import globals from 'globals';

export default [
  js.configs.recommended,
  {
    files: ['js/**/*.js'],
    languageOptions: { ecmaVersion: 2024, sourceType: 'module', globals: { ...globals.browser } },
    rules: {
      'no-undef': 'error',                    // variável ou função que não existe (ex.: nome digitado errado)
      'no-unused-vars': ['warn', { args: 'none', caughtErrors: 'none' }], // variável criada e nunca usada
      'no-unreachable': 'error',              // código depois de um return, que nunca roda
      'no-dupe-keys': 'error',                // a mesma propriedade escrita duas vezes num objeto
      'no-self-assign': 'error',
      'no-constant-condition': ['warn', { checkLoops: false }],
      'eqeqeq': ['warn', 'smart'],            // prefira === a ==
      'no-empty': ['warn', { allowEmptyCatch: true }],
    },
  },
];
