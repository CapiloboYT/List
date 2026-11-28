const { test } = require('node:test');
const assert = require('node:assert/strict');
const L = require('../src/library.cjs');
function memory(values = {}) { const data = new Map(Object.entries(values)); return { data, getItem: async k => data.get(k) ?? null, setItem: async (k,v) => { data.set(k,v); } }; }
const seed = [{ id: 'a', title: 'Serie', episodesWatched: 7, totalEpisodes: 12, status: 'Viendo', score: 8 }];
test('v1 migration preserves IDs, title, status, score and progress in season 1', async () => {
  const raw = JSON.stringify(seed), storage = memory({ [L.V1_KEY]: raw });
  const result = await L.loadLibrary(storage, []);
  assert.equal(result.migrated, true); assert.equal(result.library[0].id, 'a');
  assert.equal(result.library[0].status, 'Viendo'); assert.equal(result.library[0].score, 8);
  assert.deepEqual(result.library[0].seasons[0], { id: 'season-1', name: 'Temporada 1', episodesWatched: 7, totalEpisodes: 12 });
  assert.equal(storage.data.get(L.V1_KEY), raw);
  assert.deepEqual(L.decode(storage.data.get(L.V2_KEY)), result.library);
});
test('empty saved v1 stays empty instead of reloading seeds', async () => {
  assert.deepEqual((await L.loadLibrary(memory({ [L.V1_KEY]: '[]' }), seed)).library, []);
});
test('v1 over-counted progress is preserved instead of silently losing episodes', async () => {
  const storage = memory({ [L.V1_KEY]: JSON.stringify([{ ...seed[0], episodesWatched: 24, totalEpisodes: 12 }]) });
  const result = await L.loadLibrary(storage, []);
  assert.equal(result.library[0].seasons[0].episodesWatched, 24);
  assert.equal(result.library[0].seasons[0].totalEpisodes, 24);
  assert.equal(L.decode(storage.data.get(L.V2_KEY))[0].seasons[0].episodesWatched, 24);
});
test('v2 wins over v1 and migration is idempotent', async () => {
  const storage = memory({ [L.V1_KEY]: JSON.stringify(seed), [L.V2_KEY]: L.encode([]) });
  assert.deepEqual((await L.loadLibrary(storage, seed)).library, []);
  assert.equal((await L.loadLibrary(storage, seed)).migrated, false);
});
test('corrupt v1 is rejected without writing v2', async () => {
  const storage = memory({ [L.V1_KEY]: '{broken' });
  await assert.rejects(L.loadLibrary(storage, seed)); assert.equal(storage.data.has(L.V2_KEY), false);
});
test('corrupt v2 is left intact and never replaced with seeds', async () => {
  const storage = memory({ [L.V2_KEY]: '{broken' });
  await assert.rejects(L.loadLibrary(storage, seed)); assert.equal(storage.data.get(L.V2_KEY), '{broken');
});
test('failed migration write can be retried using intact v1', async () => {
  const storage = memory({ [L.V1_KEY]: JSON.stringify(seed) });
  const original = storage.setItem; storage.setItem = async () => { throw new Error('Disk full'); };
  await assert.rejects(L.loadLibrary(storage, [])); assert.equal(storage.data.has(L.V2_KEY), false);
  storage.setItem = original; assert.equal((await L.loadLibrary(storage, [])).library[0].seasons[0].episodesWatched, 7);
});
test('unknown total stays null; season counters remain independent', () => {
  const item = L.normalizeItem({ title: 'Serie', seasons: [{ id: 's1', episodesWatched: 12, totalEpisodes: 12 }, { id: 's2', episodesWatched: 3, totalEpisodes: null }] }, 0);
  assert.equal(item.seasons[0].episodesWatched, 12); assert.equal(item.seasons[1].episodesWatched, 3);
  assert.equal(item.seasons[1].totalEpisodes, null); assert.equal(L.progress(item), 15);
});
test('normalization clamps bad counters and scores', () => {
  const item = L.normalizeItem({ title: 'Serie', score: 99, seasons: [{ episodesWatched: 99, totalEpisodes: 12 }, { episodesWatched: -2, totalEpisodes: '' }] }, 0);
  assert.equal(item.score, 10); assert.equal(item.seasons[0].episodesWatched, 12); assert.equal(item.seasons[1].episodesWatched, 0); assert.equal(item.seasons[1].totalEpisodes, null);
});
test('missing score stays null; zero is a valid personal score', () => {
  assert.equal(L.normalizeItem({ title: 'A' }, 0).score, null); assert.equal(L.normalizeItem({ title: 'A', score: 0 }, 0).score, 0);
});
test('export/import round trip preserves seasons, metadata, scores and dates', () => {
  const items = L.normalizeLibrary([{ ...seed[0], coverImage: 'https://example.com/cover.jpg', synopsis: 'Sinopsis', nextSeason: { label: 'T2', date: '2027-04-15', enabled: true } }]);
  assert.deepEqual(L.decode(L.encode(items)), items);
});
test('invalid backup formats, duplicate IDs and season IDs are rejected', () => {
  for (const value of ['null', '{}', '{"format":"AnimeList","version":999,"library":[]}', '[{"title":""}]']) assert.throws(() => L.decode(value));
  assert.throws(() => L.normalizeLibrary([...seed, ...seed]));
  assert.throws(() => L.normalizeLibrary([{ title: 'A', seasons: [{ id: 's' }, { id: 's' }] }]));
});
test('calendar validation rejects impossible dates including non-leap February 29', () => {
  assert.equal(L.isDate('2027-02-29'), false); assert.equal(L.isDate('2028-02-29'), true);
  assert.equal(L.isDate('2027-04-31'), false); assert.equal(L.isDate('2027-13-01'), false); assert.equal(L.isDate('15/04/2027'), false);
  const date = new Date(L.reminderTime('2027-04-15')); assert.equal(date.getHours(), 9); assert.equal(date.getDate(), 15);
});
test('writes are serialized even when rapid changes have different latency', async () => {
  const storage = memory({ [L.V2_KEY]: L.encode(seed) });
  const set = storage.setItem; storage.setItem = async (k,v) => { await new Promise(r => setTimeout(r, 2)); await set(k,v); };
  const write = L.createWriter(storage);
  await Promise.all([write([{ ...seed[0], title: 'First' }]), write([{ ...seed[0], title: 'Last' }])]);
  assert.equal(L.decode(storage.data.get(L.V2_KEY))[0].title, 'Last');
  assert.equal(L.decode(storage.data.get(L.RECOVERY_KEY))[0].title, 'First');
});
test('failed save does not break later saves', async () => {
  const storage = memory(); let fail = true; const set = storage.setItem;
  storage.setItem = async (k,v) => { if (fail) { fail = false; throw new Error('Disk full'); } await set(k,v); };
  const write = L.createWriter(storage); await assert.rejects(write(seed)); await write([]);
  assert.deepEqual(L.decode(storage.data.get(L.V2_KEY)), []);
});
test('restore keeps original raw data, including corrupted data, for recovery', async () => {
  const storage = memory({ [L.V2_KEY]: 'corrupt' }); await L.restoreLibrary(storage, seed);
  assert.equal(storage.data.get('@animelist/before_restore_v2'), 'corrupt'); assert.equal(L.decode(storage.data.get(L.V2_KEY)).length, 1);
});
test('import can be undone through the previous local backup', async () => {
  const previous = L.encode(seed);
  const storage = memory({ [L.V2_KEY]: previous });
  await L.restoreLibrary(storage, []);
  assert.deepEqual(L.decode(storage.data.get(L.V2_KEY)), []);
  assert.equal(storage.data.get(L.RECOVERY_KEY), previous);
});
test('AniList import retains real cover and synopsis, stripping HTML', () => {
  const item = L.fromAniList({ id: 123, title: { romaji: 'Anime' }, episodes: 24, coverImage: { large: 'https://example.com/image.jpg' }, genres: ['Aventura'], description: '<b>Hola</b><br>mundo &amp; más' });
  assert.equal(item.coverImage, 'https://example.com/image.jpg'); assert.equal(item.synopsis, 'Hola\nmundo & más'); assert.equal(item.aniListId, 123); assert.equal(item.seasons[0].totalEpisodes, 24);
});
