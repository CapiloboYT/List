const ALL_GENRES = 'Todos los géneros';
const fold = value => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();
const translations = {
  action: 'Acción', accion: 'Acción', adventure: 'Aventura', aventura: 'Aventura',
  comedy: 'Comedia', comedia: 'Comedia', drama: 'Drama', fantasy: 'Fantasía', fantasia: 'Fantasía',
  horror: 'Terror', terror: 'Terror', mystery: 'Misterio', misterio: 'Misterio',
  romance: 'Romance', 'sci-fi': 'Ciencia ficción', 'ciencia ficcion': 'Ciencia ficción',
  'slice of life': 'Slice of life', sports: 'Deportes', deportes: 'Deportes',
  supernatural: 'Sobrenatural', sobrenatural: 'Sobrenatural', thriller: 'Thriller',
  psychological: 'Psicológico', psicologico: 'Psicológico', music: 'Música', musica: 'Música',
  mecha: 'Mecha', 'mahou shoujo': 'Magical girl', 'magical girl': 'Magical girl',
  ecchi: 'Ecchi', isekai: 'Isekai', 'sin clasificar': 'Sin clasificar'
};
function splitGenres(genre) {
  const parts = typeof genre === 'string' ? genre.split(/\s*[/,;|·]\s*/).filter(x => x.trim()) : [];
  return [...new Set((parts.length ? parts : ['Sin clasificar']).map(x => translations[fold(x)] || x.trim()))];
}
function availableGenres(library) {
  return [...new Set(library.flatMap(x => splitGenres(x.genre)))].sort((a,b) => a.localeCompare(b, 'es'));
}
function filterLibrary(library, { status = 'Todos', genre = ALL_GENRES, query = '' } = {}) {
  return library.filter(x => (status === 'Todos' || x.status === status) &&
    (genre === ALL_GENRES || splitGenres(x.genre).some(g => fold(g) === fold(genre))) &&
    fold(x.title).includes(fold(query))).sort((a,b) => a.title.localeCompare(b.title, 'es'));
}
module.exports = { ALL_GENRES, splitGenres, availableGenres, filterLibrary };
