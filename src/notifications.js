import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { createReconciler } from './reminderCore.cjs';

let notificationScope='guest';
export function setNotificationScope(value){notificationScope=value;}

if (Platform.OS !== 'web') Notifications.setNotificationHandler({ handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }) });
export async function requestReminders() {
  if (Platform.OS === 'web') return false;
  try {
    if (Platform.OS === 'android') await Notifications.setNotificationChannelAsync('premieres', { name: 'Estrenos y temporadas', importance: Notifications.AndroidImportance.DEFAULT });
    let result = await Notifications.getPermissionsAsync();
    if (!result.granted) result = await Notifications.requestPermissionsAsync();
    return result.granted;
  } catch {
    return false;
  }
}
export const reconcileReminders = Platform.OS === 'web' ? async () => {} : createReconciler({
  scope:()=>notificationScope,
  matches: (notification,scope) => (notification.content.data?.scope||'guest')===scope,
  getAll: () => Notifications.getAllScheduledNotificationsAsync(),
  cancel: id => Notifications.cancelScheduledNotificationAsync(id),
  schedule: (target, owner,scope) => Notifications.scheduleNotificationAsync({
    identifier: target.id,
    content: { title: target.title, body: target.label, sound: 'default', data: { owner, scope, time: target.time, seriesId: target.seriesId } },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: new Date(target.time), channelId: 'premieres' }
  })
});
