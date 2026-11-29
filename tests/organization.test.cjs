const { test } = require('node:test');
const assert = require('node:assert/strict');
const { ALL_GENRES, splitGenres, availableGenres, filterLibrary } = require('../src/organization.cjs');
const library = [
  { id: 'b', title: 'Zeta', genre: 'Acción / Fantasía', status: 'Pendiente' },
  { id: 'a', title: 'Águila', genre: 'Action / Adventure', status: 'Viendo' },
  { id: 'c', title: 'Beta', genre: 'Comedia / Romance', status: 'Viendo' },
  { id: 'd', title: 'Delta', genre: '', status: 'Completado' }
];
test('genres split multi-genre series and combine English and Spanish AniList labels', () => {
  assert.deepEqual(splitGenres('Action / Acción / Fantasy'), ['Acción', 'Fantasía']);
  assert.deepEqual(availableGenres(library), ['Acción', 'Aventura', 'Comedia', 'Fantasía', 'Romance', 'Sin clasificar']);
});
test('genre filter works with status and search while keeping alphabetical order', () => {
  assert.deepEqual(filterLibrary(library, { genre: 'Acción' }).map(x => x.id), ['a', 'b']);
  assert.deepEqual(filterLibrary(library, { genre: 'Acción', status: 'Viendo', query: 'aguila' }).map(x => x.id), ['a']);
  assert.deepEqual(filterLibrary(library, { genre: 'Romance', status: 'Pendiente' }), []);
});
test('clearing genre restores alphabetical list without mutating the library', () => {
  assert.deepEqual(filterLibrary(library, { genre: ALL_GENRES }).map(x => x.id), ['a', 'c', 'd', 'b']);
  assert.deepEqual(library.map(x => x.id), ['b', 'a', 'c', 'd']);
});
test('manual genres and unclassified items remain available', () => {
  assert.deepEqual(splitGenres('Histórico, Médico; Música'), ['Histórico', 'Médico', 'Música']);
  assert.deepEqual(filterLibrary(library, { genre: 'Sin clasificar' }).map(x => x.id), ['d']);
  assert.deepEqual(availableGenres([]), []);
});
