const KEY = '@animelist/preferences_v1';
const DEFAULTS = { theme: 'dark', textScale: 1, cardDensity: 'comfortable', libraryNavigation: 'vertical', defaultReminderTime: '09:00', retentionDays: 30, autoBackup: false, backupFrequency: 'changes', backupKeep: 10, backupFolder: null, checkUpdates: true };
function normalizePreferences(raw={}) {
  return {
    theme: ['dark','light','system'].includes(raw.theme) ? raw.theme : DEFAULTS.theme,
    textScale: [0.9,1,1.15,1.3].includes(raw.textScale) ? raw.textScale : 1,
    cardDensity: ['compact','comfortable'].includes(raw.cardDensity) ? raw.cardDensity : 'comfortable',
    libraryNavigation: raw.libraryNavigation==='horizontal'?'horizontal':'vertical',
    defaultReminderTime: /^([01]\d|2[0-3]):[0-5]\d$/.test(raw.defaultReminderTime || '') ? raw.defaultReminderTime : '09:00',
    retentionDays: raw.retentionDays === null ? null : Number.isInteger(raw.retentionDays) && raw.retentionDays >= 1 && raw.retentionDays <= 3650 ? raw.retentionDays : 30,
    autoBackup: raw.autoBackup === true,
    backupFrequency: raw.backupFrequency === 'daily' ? 'daily' : 'changes',
    backupKeep: [3,10,20].includes(raw.backupKeep) ? raw.backupKeep : 10,
    backupFolder: typeof raw.backupFolder === 'string' && raw.backupFolder.startsWith('content://') ? raw.backupFolder : null,
    checkUpdates: raw.checkUpdates !== false
  };
}
function palette(prefs, system='dark') {
  const light = (prefs.theme === 'system' ? system : prefs.theme) === 'light';
  return light ? { mode:'light',bg:'#F7F6FC',panel:'#FFFFFF',line:'#D8D4E5',text:'#1C1830',muted:'#615A75',purple:'#7250C8',green:'#16744F',red:'#BE3449',onAccent:'#FFFFFF',highlight:'#E8E0FA' } : { mode:'dark',bg:'#090910',panel:'#171724',line:'#303046',text:'#F4F2FF',muted:'#B4B0C9',purple:'#B19AFF',green:'#72DFB4',red:'#FF9A9A',onAccent:'#160D2A',highlight:'#302644' };
}
module.exports = { KEY, DEFAULTS, normalizePreferences, palette };
