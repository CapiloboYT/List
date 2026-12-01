const { test } = require('node:test');
const assert = require('node:assert/strict');
const { normalizeLibrary, encode, decode } = require('../src/library.cjs');
const { filterLibrary, availableLists } = require('../src/organization.cjs');
const { nextEpisode, continueWatching, advanceEpisode, calendarMonth, monthPremieres, dateBefore, headerMotion } = require('../src/collection.cjs');
const series = raw => normalizeLibrary([{ id: 'a', title: 'Anime', ...raw }])[0];
test('favorites and personal lists survive old-data normalization and backup round trips', () => {
  const old = series({}); assert.equal(old.favorite, false); assert.deepEqual(old.lists, []); assert.equal(old.lastWatchedAt, 0);
  const item = series({ favorite: true, lists: [' Para repetir ', 'Para repetir', 'para repetir', '', 1, 'Ver con amigos'], lastWatchedAt: 12345, nextSeason: { date: '2027-04-15', time: '18:30', advanceDays: 7, enabled: true } });
  assert.deepEqual(item.lists, ['Para repetir','Ver con amigos']);
  assert.deepEqual(decode(encode([item])), [item]);
});
test('sorting by rating keeps zero above unrated series and uses alphabetic ties', () => {
  const items = normalizeLibrary([{ id:'a',title:'Zeta',score:9 },{id:'b',title:'Beta',score:9},{id:'c',title:'Cero',score:0},{id:'d',title:'Águila',score:null}]);
  assert.deepEqual(filterLibrary(items,{sort:'score'}).map(x=>x.id), ['b','a','c','d']);
  assert.deepEqual(items.map(x=>x.id), ['a','b','c','d']);
});
test('favorites, lists, genre, status and rating filters combine without modifying data', () => {
  const items = [series({ favorite:true, lists:['Repetir'],genre:'Action',status:'Viendo',score:8 }), series({ id:'b',favorite:false,lists:['repetir'],genre:'Acción',status:'Viendo',score:10 })];
  assert.deepEqual(availableLists(items), ['Repetir']);
  assert.deepEqual(filterLibrary(items,{favoriteOnly:true,list:'repetir',genre:'Acción',status:'Viendo',sort:'score'}).map(x=>x.id), ['a']);
});
test('continue watching advances to the next season and excludes abandoned or completed series', () => {
  const item = series({ status:'Viendo',seasons:[{id:'s1',episodesWatched:12,totalEpisodes:12},{id:'s2',episodesWatched:0,totalEpisodes:12}] });
  assert.equal(nextEpisode(item).season.id,'s2'); assert.equal(nextEpisode(item).episode,1);
  const result = advanceEpisode([item],'a',2000)[0];
  assert.equal(result.seasons[0].episodesWatched,12); assert.equal(result.seasons[1].episodesWatched,1); assert.equal(result.lastWatchedAt,2000);
  assert.equal(continueWatching([item,series({id:'b',status:'Abandonado'}),series({id:'c',status:'Completado'})]).length,1);
});
test('fully watched known seasons cannot overrun; unknown totals keep incrementing', () => {
  const full = series({status:'Viendo',episodesWatched:12,totalEpisodes:12});
  assert.equal(nextEpisode(full),null); assert.deepEqual(advanceEpisode([full],'a'),[full]);
  assert.equal(continueWatching([full]).length,0);
  const unknown = series({episodesWatched:20,totalEpisodes:null});
  assert.equal(advanceEpisode([unknown],'a',1)[0].seasons[0].episodesWatched,21);
});
test('continue watching prefers the most recent unfinished season and recent series', () => {
  const item = series({status:'Viendo',lastWatchedAt:50,seasons:[{id:'s1',episodesWatched:5,totalEpisodes:null},{id:'s2',episodesWatched:3,totalEpisodes:12}]});
  assert.equal(nextEpisode(item).season.id,'s2');
  assert.equal(continueWatching([series({id:'b',status:'Viendo',lastWatchedAt:1}),item])[0].id,'a');
});
test('calendar uses Monday-first cells and handles leap February and year transitions', () => {
  const cells = calendarMonth(2028,1);
  assert.equal(cells.filter(Boolean).length,29); assert.equal(cells[0],null); assert.equal(cells[1].day,1);
  assert.equal(new Set(cells.filter(Boolean).map(x=>x.key)).size,29);
  assert.equal(dateBefore('2027-01-02',3),'2026-12-30');
});
test('resume remembers a revisited season rather than incorrectly jumping to a later season', () => {
  const item=series({status:'Viendo',activeSeasonId:'s1',seasons:[{id:'s1',episodesWatched:5,totalEpisodes:12},{id:'s2',episodesWatched:3,totalEpisodes:12}]});
  assert.equal(nextEpisode(item).season.id,'s1');
  assert.equal(advanceEpisode([item],'a',100)[0].activeSeasonId,'s1');
  assert.equal(decode(encode([item]))[0].activeSeasonId,'s1');
});
test('calendar includes dated premieres with or without a notification', () => {
  const items=[series({nextSeason:{date:'2027-04-15',enabled:false}}),series({id:'b',nextSeason:{date:'2027-05-01',enabled:true}})];
  assert.deepEqual(monthPremieres(items,2027,3).map(x=>x.id),['a']);
});
test('header hides downwards, reappears upwards, ignores jitter and resets at the top', () => {
  let state={offset:0,travel:0,visible:true};
  state=headerMotion(state,50); assert.equal(state.visible,false);
  state=headerMotion(state,45); assert.equal(state.visible,false);
  state=headerMotion(state,30); assert.equal(state.visible,true);
  state=headerMotion(state,31); assert.equal(state.visible,true);
  state=headerMotion(state,-10); assert.equal(state.visible,true); assert.equal(state.offset,0);
});
