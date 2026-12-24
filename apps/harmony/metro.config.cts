import type { InputConfigT } from 'metro-config';

const path = require('node:path') as typeof import('node:path');
const {mergeConfig, getDefaultConfig} = require('@react-native/metro-config') as typeof import('@react-native/metro-config');
const {
  createHarmonyMetroConfig,
} = require('@react-native-oh/react-native-harmony/metro.config') as typeof import('@react-native-oh/react-native-harmony/metro.config');

const config: InputConfigT = {
  watchFolders: [path.resolve(__dirname, '../../src/screens')],
  resolver: {
    disableHierarchicalLookup: true,
    nodeModulesPaths: [path.join(__dirname, 'node_modules')],
  },
  transformer: {
    getTransformOptions: async () => ({
      transform: {
        experimentalImportSupport: false,
        inlineRequires: true,
      },
    }),
  },
};

module.exports = mergeConfig(
  getDefaultConfig(__dirname),
  createHarmonyMetroConfig({
    reactNativeHarmonyPackageName: '@react-native-oh/react-native-harmony',
  }),
  config,
);

