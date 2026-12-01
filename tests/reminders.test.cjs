const { test } = require('node:test');
const assert = require('node:assert/strict');
const { normalizeLibrary, reminderTime } = require('../src/library.cjs');
const { OWNER, createReconciler } = require('../src/reminderCore.cjs');
const now = new Date(2027, 0, 1).getTime();
const items = (date = '2027-04-15') => normalizeLibrary([{ id: 'a', title: 'Serie', nextSeason: { label: 'Temporada 2', date, enabled: true } }]);
function mock(initial = []) {
  const pending = new Map(initial.map(x => [x.identifier, x])); let schedules = 0;
  return { pending, get schedules() { return schedules; }, getAll: async () => [...pending.values()], cancel: async id => { pending.delete(id); }, schedule: async (x, owner) => { schedules++; pending.set(x.id, { identifier: x.id, content: { title: x.title, body: x.label, data: { owner, time: x.time } } }); } };
}
test('repeated saves and simultaneous syncs schedule only one notification', async () => {
  const api = mock(), sync = createReconciler(api); await Promise.all([sync(items(), now), sync(items(), now), sync(items(), now)]);
  assert.equal(api.pending.size, 1); assert.equal(api.schedules, 1);
});
test('changing date replaces the previous reminder', async () => {
  const api = mock(), sync = createReconciler(api); await sync(items(), now); await sync(items('2027-05-01'), now);
  assert.equal(api.pending.size, 1); assert.equal(api.pending.get('animelist:a').content.data.time, reminderTime('2027-05-01'));
});
test('changing only the reminder hour replaces the old notification without duplicating it', async () => {
  const api = mock(), sync = createReconciler(api);
  await sync(items(), now);
  const later = items(); later[0].nextSeason.time = '18:45';
  await sync(later, now); await sync(later, now);
  assert.equal(api.pending.size, 1);
  assert.equal(api.schedules, 2);
  assert.equal(api.pending.get('animelist:a').content.data.time, reminderTime('2027-04-15', '18:45'));
});
test('changing title or premiere label updates notification content', async () => {
  const api = mock(), sync = createReconciler(api); await sync(items(), now); const changed = items(); changed[0].title = 'Nuevo título'; changed[0].nextSeason.label = 'Tercera temporada'; await sync(changed, now);
  assert.equal(api.pending.get('animelist:a').content.title, 'Nuevo título'); assert.equal(api.pending.get('animelist:a').content.body, 'Tercera temporada');
});
test('deleting a series, disabling reminder or restoring empty library cancels it', async () => {
  for (const next of [[], items().map(x => ({ ...x, nextSeason: { ...x.nextSeason, enabled: false } }))]) {
    const api = mock(), sync = createReconciler(api); await sync(items(), now); await sync(next, now); assert.equal(api.pending.size, 0);
  }
});
test('past reminders are not rescheduled after relaunch', async () => {
  const api = mock(), sync = createReconciler(api); await sync(items(), new Date(2027, 5, 1).getTime()); assert.equal(api.schedules, 0);
});
test('stale duplicate IDs are removed and unrelated notifications are preserved', async () => {
  const api = mock([{ identifier: 'legacy-duplicate', content: { data: { owner: OWNER } } }, { identifier: 'other-app-feature', content: { data: { owner: 'other' } } }]);
  await createReconciler(api)(items(), now); assert.equal(api.pending.has('legacy-duplicate'), false); assert.equal(api.pending.has('other-app-feature'), true); assert.equal(api.pending.has('animelist:a'), true);
});
test('a scheduling error is surfaced and a retry can recover', async () => {
  const api = mock(), schedule = api.schedule; let fail = true;
  api.schedule = async (...args) => { if (fail) { fail = false; throw new Error('Permission denied'); } return schedule(...args); };
  const sync = createReconciler(api); await assert.rejects(sync(items(), now)); await sync(items(), now); assert.equal(api.pending.size, 1);
});
test('advance reminders are additional, future-only and idempotent', async () => {
  const api=mock(),sync=createReconciler(api),library=items();library[0].nextSeason.advanceDays=3;
  await sync(library,now);await sync(library,now);assert.equal(api.pending.size,2);assert.equal(api.schedules,2);
  const early=api.pending.get('animelist:a:advance');assert.equal(early.content.data.time,reminderTime('2027-04-12'));
  library[0].nextSeason.advanceDays=0;await sync(library,now);assert.equal(api.pending.size,1);
});
test('a passed advance reminder is not delivered immediately or rescheduled on restart',async()=>{
  const api=mock(),library=items();library[0].nextSeason.advanceDays=7;
  await createReconciler(api)(library,new Date(2027,3,14,12).getTime());assert.equal(api.pending.size,1);
  assert.equal(api.pending.has('animelist:a:advance'),false);
});
test('both premiere reminders are cancelled when a series is deleted',async()=>{
  const api=mock(),sync=createReconciler(api),library=items();library[0].nextSeason.advanceDays=3;
  await sync(library,now);await sync([],now);assert.equal(api.pending.size,0);
});
