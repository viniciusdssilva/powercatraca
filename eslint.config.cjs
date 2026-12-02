const { defineConfig, globalIgnores } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');
const prettierConfig = require('eslint-config-prettier/flat');
const tseslint = require('typescript-eslint');

module.exports = defineConfig([
  globalIgnores([
    'legacy/', // Immutable historical source, verified through differential tests.
    '.expo/',
    'dist/',
    'web-build/',
    'android/',
    'ios/',
    'example/',
    'expo-env.d.ts',
    'coverage/',
    'test-results/',
  ]),
  expoConfig,
  {
    files: ['eslint.config.cjs', 'scripts/verify-motor.cjs'],
    languageOptions: {
      sourceType: 'commonjs',
      globals: { __dirname: 'readonly' },
    },
  },
  {
    files: ['**/*.{ts,tsx}'],
    // Expo already registers the TypeScript parser and plugin.
    extends: [...tseslint.configs.strictTypeChecked, ...tseslint.configs.stylisticTypeChecked]
      .filter((config) => config.rules)
      .map(({ name, rules }) => ({ name, rules })),
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: __dirname,
      },
    },
  },
  prettierConfig,
]);
