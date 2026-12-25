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
    // the app in the browser: iPhones on iOS 15 (Safari before 16.4) crash on a regex lookbehind
    files: ['src/**/*.{js,jsx}'],
    rules: {
      'no-restricted-syntax': ['error',
        { selector: 'Literal[regex.pattern=/\\(\\?<[=!]/]', message: 'No regex lookbehind (?<= or (?<! in the app: iOS 15 Safari crashes on it.' },
        { selector: 'NewExpression[callee.name="RegExp"] > Literal[value=/\\(\\?<[=!]/]', message: 'No regex lookbehind (?<= or (?<! in the app: iOS 15 Safari crashes on it.' },
      ],
    },
  },
  {
    // Vercel serverless functions run on Node
    files: ['api/**/*.js'],
    languageOptions: { globals: globals.node },
  },
])
