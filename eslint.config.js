// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');
const typescriptConfig = expoConfig.find((config) => config.plugins?.['@typescript-eslint']);

module.exports = defineConfig([
  expoConfig,
  {
    ...typescriptConfig,
    files: ['apps/harmony/**/*.mts', 'apps/harmony/**/*.cts'],
  },
  {
    ignores: ['dist/**', 'example/**', 'apps/harmony/harmony/**'],
  },
]);
