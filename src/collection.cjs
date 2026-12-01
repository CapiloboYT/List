function nextEpisode(item) {
  const active = s => s.totalEpisodes == null || s.episodesWatched < s.totalEpisodes;
  let index = -1;
  const last = item.seasons.findIndex(s => s.id === item.activeSeasonId);
  if (last >= 0) index = active(item.seasons[last]) ? last : item.seasons.findIndex((s,i) => i > last && active(s));
  else {
    item.seasons.forEach((s,i) => { if (s.episodesWatched > 0 && active(s)) index = i; });
    if (index < 0) index = item.seasons.findIndex(active);
  }
  return index < 0 ? null : { season: item.seasons[index], index, episode: item.seasons[index].episodesWatched + 1 };
}
function continueWatching(library) {
  return library.filter(x => x.status === 'Viendo' && nextEpisode(x)).sort((a,b) =>
    (b.lastWatchedAt || 0) - (a.lastWatchedAt || 0) || a.title.localeCompare(b.title, 'es'));
}
function advanceEpisode(library, id, now = Date.now()) {
  return library.map(item => {
    if (item.id !== id) return item;
    const next = nextEpisode(item);
    if (!next) return item;
    return { ...item, status: item.status === 'Pendiente' ? 'Viendo' : item.status, lastWatchedAt: now, activeSeasonId: next.season.id,
      seasons: item.seasons.map((s,i) => i === next.index ? { ...s, episodesWatched: next.episode } : s) };
  });
}
function localDateKey(date) {
  return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
}
function dateBefore(date, days) {
  const [y,m,d] = date.split('-').map(Number);
  return localDateKey(new Date(y,m-1,d-Number(days),12));
}
function calendarMonth(year, month) {
  const first = new Date(year, month, 1, 12);
  const offset = (first.getDay()+6)%7;
  const count = new Date(year, month+1, 0, 12).getDate();
  const cells = Array.from({ length: Math.ceil((offset+count)/7)*7 }, (_,i) => {
    const day = i-offset+1;
    return day < 1 || day > count ? null : { day, key: localDateKey(new Date(year,month,day,12)) };
  });
  return cells;
}
function monthPremieres(library, year, month) {
  const prefix = `${year}-${String(month+1).padStart(2,'0')}-`;
  return library.filter(x => x.nextSeason.date.startsWith(prefix)).sort((a,b) =>
    a.nextSeason.date.localeCompare(b.nextSeason.date) || a.title.localeCompare(b.title, 'es'));
}
function headerMotion(previous, offset) {
  const y = Math.max(0, offset);
  if (y < 12) return { offset: y, travel: 0, visible: true };
  const delta = y-previous.offset;
  const travel = Math.sign(delta) === Math.sign(previous.travel) ? previous.travel+delta : delta;
  return { offset: y, travel, visible: Math.abs(travel) < 14 ? previous.visible : travel < 0 };
}
module.exports = { nextEpisode, continueWatching, advanceEpisode, localDateKey, dateBefore, calendarMonth, monthPremieres, headerMotion };
