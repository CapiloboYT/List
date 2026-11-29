const { reminderTime } = require('./library.cjs');
const OWNER = 'animelist-v2';
function desiredReminders(library, now) {
  return library.filter(x => x.nextSeason.enabled && reminderTime(x.nextSeason.date, x.nextSeason.time) > now)
    .map(x => ({ id: `animelist:${x.id}`, title: x.title, label: x.nextSeason.label || 'Nueva temporada', time: reminderTime(x.nextSeason.date, x.nextSeason.time) }));
}
function createReconciler(api) {
  let queue = Promise.resolve();
  return (library, now = Date.now()) => {
    const desired = desiredReminders(library, now);
    const job = queue.then(async () => {
      const pending = await api.getAll();
      const keep = new Set();
      for (const notification of pending) {
        if (notification.content.data?.owner !== OWNER) continue;
        const target = desired.find(x => x.id === notification.identifier);
        const same = target && Number(notification.content.data.time) === target.time && notification.content.title === target.title && notification.content.body === target.label;
        if (same && !keep.has(target.id)) keep.add(target.id);
        else await api.cancel(notification.identifier);
      }
      for (const target of desired) {
        if (!keep.has(target.id)) await api.schedule(target, OWNER);
      }
    });
    queue = job.catch(() => {});
    return job;
  };
}
module.exports = { OWNER, desiredReminders, createReconciler };
