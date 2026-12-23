// Metro, Expo's defaults plus one folder: the code shared with the web app
// (../src/shared, plain TypeScript with no package imports; see its README).
const path = require('node:path');
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
config.watchFolders = [...(config.watchFolders ?? []), path.resolve(__dirname, '../src/shared')];

module.exports = config;
