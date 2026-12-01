import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import { defineConfig, globalIgnores } from 'eslint/config'

export default defineConfig([
  globalIgnores(['dist', 'android', 'Wanda3D', 'public', 'scratch', 'Lagos_Spatial_Repository', 'archive']),
  {
    files: ['**/*.{js,jsx}'],
    extends: [
      js.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
    ],
    languageOptions: {
      globals: globals.browser,
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
    rules: {
      // an empty catch means "this is optional, carry on" (storage, sharing, cleanup)
      'no-empty': ['error', { allowEmptyCatch: true }],
    },
  },
  {
    // Vercel serverless functions run on Node
    files: ['api/**/*.js'],
    languageOptions: { globals: globals.node },
  },
])
