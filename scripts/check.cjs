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
