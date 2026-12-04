const V1_KEY = '@animelist/library_v1';
const V2_KEY = '@animelist/library_v2';
const RECOVERY_KEY = '@animelist/recovery_v2';
const STATUSES = ['Pendiente', 'Viendo', 'Completado', 'Abandonado'];
const uid = () => `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
const integer = (v, fallback = 0) => Number.isFinite(Number(v)) ? Math.max(0, Math.floor(Number(v))) : fallback;
function text(v, fallback = '') { return typeof v === 'string' ? v : fallback; }
function normalizeSeason(raw, i) {
  const total = raw.totalEpisodes == null || raw.totalEpisodes === '' ? null : integer(raw.totalEpisodes) || null;
  const watched = integer(raw.episodesWatched);
  return { id: text(raw.id) || `season-${i + 1}`, name: text(raw.name) || `Temporada ${i + 1}`,
    totalEpisodes: total, episodesWatched: total == null ? watched : Math.min(total, watched) };
}
function normalizeItem(raw, index) {
  if (!raw || typeof raw !== 'object' || typeof raw.title !== 'string' || !raw.title.trim()) throw new Error(`Serie ${index + 1} sin título válido.`);
  // v1 only stored a single episode counter. Preserve it as season 1; never guess later seasons.
  const legacyTotal = raw.totalEpisodes == null || raw.totalEpisodes === '' ? null : integer(raw.totalEpisodes) || null;
  // v1 allowed watched > total. Keep all watched episodes during migration, extending the old total if needed.
  const seasons = Array.isArray(raw.seasons) && raw.seasons.length ? raw.seasons.map(normalizeSeason) : [normalizeSeason({ episodesWatched: raw.episodesWatched, totalEpisodes: legacyTotal == null ? null : Math.max(legacyTotal, integer(raw.episodesWatched)) }, 0)];
  if (new Set(seasons.map(s => s.id)).size !== seasons.length) throw new Error('Temporadas con identificadores duplicados.');
  const score = raw.score == null || raw.score === '' ? null : Number(raw.score);
  const next = raw.nextSeason && typeof raw.nextSeason === 'object' ? raw.nextSeason : {};
  const date = text(next.date);
  return { id: text(raw.id) || `import-${index}`, title: raw.title.trim(), genre: text(raw.genre, 'Sin clasificar'),
    status: STATUSES.includes(raw.status) ? raw.status : 'Pendiente',
    addedAt: Number.isFinite(raw.addedAt)&&raw.addedAt>0?raw.addedAt:0,
    score: Number.isFinite(score) && score != null ? Math.max(0, Math.min(10, score)) : null,
    source: text(raw.source, 'Manual'), aniListId: Number.isInteger(raw.aniListId) ? raw.aniListId : null,
    coverImage: /^https:\/\//.test(text(raw.coverImage)) ? raw.coverImage : '',
    synopsis: text(raw.synopsis), seasons,
    favorite: raw.favorite === true,
    lists: cleanLists(raw.lists),
    lastWatchedAt: Number.isFinite(raw.lastWatchedAt) ? Math.max(0, raw.lastWatchedAt) : 0,
    activeSeasonId: seasons.some(s => s.id === raw.activeSeasonId) ? raw.activeSeasonId : null,
    nextSeason: { label: text(next.label), date: isDate(date) ? date : '', time: isTime(next.time) ? next.time : '09:00', enabled: !!next.enabled && isDate(date), advanceDays: Math.min(365, integer(next.advanceDays)) }
  };
}
function normalizeLibrary(items) {
  if (!Array.isArray(items) || items.length > 10000) throw new Error('La biblioteca debe ser una lista de hasta 10.000 series.');
  const normalized = items.map(normalizeItem);
  if (new Set(normalized.map(x => x.id)).size !== normalized.length) throw new Error('La biblioteca contiene identificadores duplicados.');
  return normalized;
}
function cleanLists(value) {
  if (!Array.isArray(value)) return [];
  const found = new Set();
  return value.filter(x => typeof x === 'string').map(x => x.trim()).filter(x => {
    const key = x.toLocaleLowerCase('es');
    if (!x || found.has(key)) return false;
    found.add(key); return true;
  });
}
function isDate(s) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const [y, m, d] = s.split('-').map(Number);
  const date = new Date(y, m - 1, d, 9);
  return date.getFullYear() === y && date.getMonth() === m - 1 && date.getDate() === d;
}
function isTime(value) { return typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value); }
function reminderTime(date, time = '09:00') {
  if (!isDate(date) || !isTime(time)) return NaN;
  const [y,m,d] = date.split('-').map(Number);
  const [hours,minutes] = time.split(':').map(Number);
  const result = new Date(y,m-1,d,hours,minutes);
  // A skipped daylight-saving hour must not silently move the notification.
  if (result.getHours() !== hours || result.getMinutes() !== minutes || result.getDate() !== d) return NaN;
  return result.getTime();
}
function encode(items) { return JSON.stringify({ format: 'AnimeList', version: 2, appVersion: require('../app.json').expo.version, exportedAt: new Date().toISOString(), library: normalizeLibrary(items) }); }
function decode(data) {
  const value = JSON.parse(data);
  if (Array.isArray(value)) return normalizeLibrary(value);
  if (value?.format !== 'AnimeList' || value.version !== 2) throw new Error('Formato o versión de copia no compatible.');
  return normalizeLibrary(value.library);
}
async function loadLibrary(storage, seed) {
  const current = await storage.getItem(V2_KEY);
  if (current != null) return { library: decode(current), migrated: false };
  const legacy = await storage.getItem(V1_KEY);
  const library = legacy == null ? normalizeLibrary(seed) : decode(legacy);
  // Migration is complete only after writing v2. The original v1 key remains intact.
  await storage.setItem(V2_KEY, encode(library));
  return { library, migrated: legacy != null };
}
function createWriter(storage) {
  let queue = Promise.resolve();
  return items => {
    const snapshot = encode(items);
    const job = queue.then(async () => {
      const previous = await storage.getItem(V2_KEY);
      if (previous != null) { decode(previous); await storage.setItem(RECOVERY_KEY, previous); }
      await storage.setItem(V2_KEY, snapshot);
    });
    queue = job.catch(() => {});
    return job;
  };
}
async function restoreLibrary(storage, items) {
  const snapshot = encode(items);
  const previous = await storage.getItem(V2_KEY);
  if (previous != null) {
    await storage.setItem('@animelist/before_restore_v2', previous);
    let valid = false;
    try { decode(previous); valid = true; } catch { /* Keep corrupted raw data separately. */ }
    if (valid) await storage.setItem(RECOVERY_KEY, previous);
  }
  await storage.setItem(V2_KEY, snapshot);
}
function progress(item) { return item.seasons.reduce((n,s) => n + s.episodesWatched, 0); }
function plainText(html) {
  return text(html).replace(/<br\s*\/?\s*>/gi, '\n').replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").trim();
}
function fromAniList(media) {
  return normalizeItem({ id: uid(), addedAt:Date.now(), title: media.title.english || media.title.romaji || media.title.native,
    genre: (media.genres || []).slice(0, 3).join(' / '), source: 'AniList', aniListId: media.id,
    coverImage: media.coverImage?.large, synopsis: plainText(media.description), totalEpisodes: media.episodes }, 0);
}
module.exports = { V1_KEY, V2_KEY, RECOVERY_KEY, STATUSES, uid, normalizeItem, normalizeLibrary, isDate, isTime, reminderTime, encode, decode, loadLibrary, createWriter, restoreLibrary, progress, plainText, fromAniList };
