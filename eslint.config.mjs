// Lint config for the pure TypeScript packages. The web app has its own config.
import js from '@eslint/js';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['**/node_modules/**', 'apps/**', 'supabase/**'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['packages/*/src/**/*.ts'],
    rules: {
      // Domain packages must stay framework-independent (CLAUDE.md section 13).
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['react', 'react-dom', 'next', 'next/*', '@xyflow/*', 'zustand'],
              message: 'Domain packages must not depend on UI frameworks.',
            },
            { group: ['@supabase/*'], message: 'Domain packages must not depend on Supabase.' },
          ],
        },
      ],
    },
  },
);
