const fs = require('node:fs');
const path = require('node:path');
const parser = require('@babel/parser');
for (const file of ['App.js', ...fs.readdirSync('src').filter(x => x.endsWith('.js')).map(x => `src/${x}`)]) {
  parser.parse(fs.readFileSync(file, 'utf8'), { sourceType: 'module', plugins: ['jsx'] });
  console.log(`Syntax OK: ${file}`);
}
const config = JSON.parse(fs.readFileSync('app.json', 'utf8')).expo;
if (config.android.package !== 'com.semidan.animelist') throw new Error('Android ID changed: v1 updates would not migrate.');
if (config.plugins.includes('@react-native-async-storage/async-storage')) throw new Error('AsyncStorage is not an Expo config plugin.');
console.log('Android package and Expo plugins OK');
for (const asset of [config.icon, config.android.adaptiveIcon?.foregroundImage]) {
  if (!asset || !fs.existsSync(asset)) throw new Error('Missing launcher icon.');
  const data = fs.readFileSync(asset);
  if (data.toString('hex', 0, 8) !== '89504e470d0a1a0a' || data.readUInt32BE(16) !== data.readUInt32BE(20)) throw new Error('Launcher icon must be a square PNG.');
}
console.log('Launcher icon assets OK');
const fontVersion = require('expo-font/package.json').version;
const expectedFont = require('expo/bundledNativeModules.json')['expo-font'];
if (!require('semver').satisfies(fontVersion, expectedFont)) throw new Error(`expo-font ${fontVersion} is incompatible with this Expo SDK (expected ${expectedFont}). Declare the SDK-compatible version explicitly; npm may auto-install an incompatible peer.`);
console.log('Native font module matches the Expo SDK');
