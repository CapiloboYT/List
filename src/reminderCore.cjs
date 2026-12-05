const { reminderTime } = require('./library.cjs');
const { dateBefore } = require('./collection.cjs');
const OWNER = 'animelist-v2';
function desiredReminders(library, now) {
  const desired = [];
  for (const x of library) {
    if (!x.nextSeason.enabled) continue;
    const time = reminderTime(x.nextSeason.date, x.nextSeason.time);
    if (!(time > now)) continue;
    const label = x.nextSeason.label || 'Nueva temporada';
    desired.push({ id: `animelist:${x.id}`, title: x.title, label, time, seriesId:x.id });
    const days = x.nextSeason.advanceDays || 0;
    const early = days > 0 ? reminderTime(dateBefore(x.nextSeason.date, days), x.nextSeason.time) : NaN;
    if (early > now) desired.push({ id: `animelist:${x.id}:advance`, title: x.title, label: `En ${days} día${days === 1 ? '' : 's'} · ${label}`, time: early, seriesId:x.id });
  }
  return desired;
}
function createReconciler(api) {
  let queue = Promise.resolve();
  return (library, now = Date.now()) => {
    const scope=api.scope?.();
    const desired = desiredReminders(library, now);
    const job = queue.then(async () => {
      const pending = await api.getAll();
      const keep = new Set();
      for (const notification of pending) {
        if (notification.content.data?.owner !== OWNER) continue;
        const target = desired.find(x => x.id === notification.identifier);
        const same = target && (!api.matches||api.matches(notification,scope)) && Number(notification.content.data.time) === target.time && notification.content.title === target.title && notification.content.body === target.label;
        if (same && !keep.has(target.id)) keep.add(target.id);
        else await api.cancel(notification.identifier);
      }
      for (const target of desired) {
        if (!keep.has(target.id)) await api.schedule(target, OWNER,scope);
      }
    });
    queue = job.catch(() => {});
    return job;
  };
}
module.exports = { OWNER, desiredReminders, createReconciler };
