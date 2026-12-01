const { test } = require('node:test');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const L = require('../src/library.cjs');
test('old v2 libraries and v1 entries keep 09:00 without losing premiere reminders', () => {
  const item = L.normalizeItem({ title: 'Anime', nextSeason: { date: '2027-04-15', label: 'T2', enabled: true } }, 0);
  assert.deepEqual(item.nextSeason, { date: '2027-04-15', label: 'T2', enabled: true, time: '09:00', advanceDays: 0 });
  assert.equal(L.normalizeItem({ title: 'Anime' }, 0).nextSeason.time, '09:00');
});
test('24-hour times reject incomplete, impossible and ambiguous values', () => {
  for (const value of ['00:00', '09:00', '18:45', '23:59']) assert.equal(L.isTime(value), true);
  for (const value of ['', '9:00', '24:00', '12:60', '-1:00', '18:5', '18:30 pm', null]) assert.equal(L.isTime(value), false);
  assert.equal(Number.isNaN(L.reminderTime('2027-04-15', '24:00')), true);
});
test('selected hour and minute are used on the selected local date including midnight', () => {
  for (const time of ['00:00', '18:45', '23:59']) {
    const date = new Date(L.reminderTime('2027-04-15', time));
    assert.equal(date.getDate(), 15);
    assert.equal(date.getHours(), Number(time.slice(0,2)));
    assert.equal(date.getMinutes(), Number(time.slice(3)));
  }
});
test('same-day evening reminder is still in the future after the old 09:00 default', () => {
  const noon = new Date(2027,3,15,12,0).getTime();
  assert.ok(L.reminderTime('2027-04-15', '18:30') > noon);
  assert.ok(L.reminderTime('2027-04-15', '09:00') < noon);
});
test('backup round trip preserves a custom reminder time', () => {
  const library = L.normalizeLibrary([{ title: 'Anime', nextSeason: { date: '2027-04-15', time: '18:45', enabled: true } }]);
  assert.deepEqual(L.decode(L.encode(library)), library);
  assert.equal(L.decode(L.encode(library))[0].nextSeason.time, '18:45');
});
test('a nonexistent daylight-saving hour is rejected instead of silently moved', () => {
  const result = execFileSync(process.execPath, ['-e', "const L=require('./src/library.cjs');console.log(Number.isNaN(L.reminderTime('2027-03-28','02:30')));"], { cwd: process.cwd(), env: { ...process.env, TZ: 'Europe/Madrid' }, encoding: 'utf8' });
  assert.equal(result.trim(), 'true');
});
