const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createCoverCache, KEY, fileKey } = require('../src/coverCache.cjs');
function fixture(initial) {
  const records = new Map(initial ? [[KEY, initial]] : []), files = new Map(); let downloads=0, status=200, fail=false;
  const storage={getItem:async k=>records.get(k)||null,setItem:async(k,v)=>{if(fail)throw Error('Disk full');records.set(k,v);}};
  const fs={getInfoAsync:async uri=>({exists:files.has(uri),size:files.get(uri)||0}),makeDirectoryAsync:async()=>{},downloadAsync:async(url,uri)=>{downloads++;files.set(uri,100);return{uri,status};},deleteAsync:async uri=>{files.delete(uri);}};
  const cache=createCoverCache({storage,fs,directory:'file:///covers/'});
  return {cache,records,files,get downloads(){return downloads;},set status(v){status=v;},set fail(v){fail=v;}};
}
test('downloaded covers resolve to persistent files and are reused offline', async()=>{
  const f=fixture(),url='https://example.com/a.jpg'; const uri=await f.cache.cache(url);
  assert.ok(uri.startsWith('file:///covers/')); assert.equal(await f.cache.get(url),uri);
  await f.cache.cache(url); assert.equal(f.downloads,1);
});
test('concurrent requests for the same cover download only once',async()=>{
  const f=fixture(),url='https://example.com/a.jpg';
  const results=await Promise.all([f.cache.cache(url),f.cache.cache(url),f.cache.cache(url)]);
  assert.equal(new Set(results).size,1); assert.equal(f.downloads,1);
});
test('different simultaneous downloads preserve every manifest entry',async()=>{
  const f=fixture();await Promise.all(['a','b','c'].map(x=>f.cache.cache('https://example.com/'+x)));
  assert.equal(Object.keys(JSON.parse(f.records.get(KEY))).length,3);
});
test('failed HTTP responses and failed manifest writes leave no false offline cover',async()=>{
  const f=fixture(),url='https://example.com/a.jpg';f.status=404;
  await assert.rejects(f.cache.cache(url));assert.equal(await f.cache.get(url),null);
  f.status=200;f.fail=true;await assert.rejects(f.cache.cache(url));assert.equal(f.files.size,0);
  f.fail=false;assert.ok(await f.cache.cache(url));
});
test('missing files and corrupt manifests are recoverable without touching the library',async()=>{
  const f=fixture('{broken'),url='https://example.com/a.jpg';await f.cache.cache(url);f.files.clear();
  assert.equal(await f.cache.get(url),null);await f.cache.cache(url);assert.equal(f.downloads,2);
  assert.equal(f.records.has('@animelist/library_v2'),false);
});
test('non-HTTPS URLs and unsafe manifest paths are ignored',async()=>{
  const url='https://example.com/a.jpg';const f=fixture(JSON.stringify({[url]:{file:'../../other-file',bytes:100}}));
  assert.equal(await f.cache.get(url),null);assert.equal(await f.cache.cache('file:///private'),null);
  assert.match(fileKey(url),/^[a-f0-9]+-[a-f0-9]+-\d+\.img$/);
});
test('same cover shown in multiple category rows shares one file lookup, but later missing files are detected',async()=>{const url='https://example.com/a.jpg';let exists=true,reads=0;const cache=createCoverCache({storage:{getItem:async()=>JSON.stringify({[url]:{file:fileKey(url),bytes:10}}),setItem:async()=>{}},directory:'file:///covers/',fs:{getInfoAsync:async()=>{reads++;await new Promise(r=>setTimeout(r,5));return {exists};}}});await Promise.all(Array.from({length:12},()=>cache.get(url)));assert.equal(reads,1);exists=false;assert.equal(await cache.get(url),null);assert.equal(reads,2);});
