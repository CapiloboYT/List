import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as FileSystem from 'expo-file-system/legacy';
import * as SecureStore from 'expo-secure-store';
import * as Notifications from 'expo-notifications';
import { createBackups } from './backups.cjs';
import { nativeEntry } from './inbox.cjs';
import { fetchPublicRelease } from './updates.cjs';
export const TOKEN_KEY='animelist.github.readonly';
const native=Platform.OS!=='web';
export function backupService(changed,storage=AsyncStorage){
  return createBackups(storage,{
    save:async(raw,name,folder)=>{
      if(!native)throw Error('Las copias de archivos están disponibles en Android.');
      if(folder){const uri=await FileSystem.StorageAccessFramework.createFileAsync(folder,name,'application/json');await FileSystem.writeAsStringAsync(uri,raw);return uri;}
      const directory=`${FileSystem.documentDirectory}backups/`;
      await FileSystem.makeDirectoryAsync(directory,{intermediates:true});
      const uri=directory+name;await FileSystem.writeAsStringAsync(uri,raw);return uri;
    },
    remove:async(uri,name)=>{
      if(!/^AnimeList-(manual|auto|before-restore)-[\da-z-]+\.json$/.test(name))throw Error('Archivo ajeno al registro de copias.');
      if(uri.startsWith(`${FileSystem.documentDirectory}backups/`)||uri.startsWith('content://'))await FileSystem.deleteAsync(uri,{idempotent:true});
    }
  },changed);
}
export async function chooseBackupFolder(){
  if(Platform.OS!=='android')throw Error('La selección de carpeta se ofrece en Android.');
  const result=await FileSystem.StorageAccessFramework.requestDirectoryPermissionsAsync();
  return result.granted?result.directoryUri:null;
}
export async function removeGitHubToken(){if(native)await SecureStore.deleteItemAsync(TOKEN_KEY);}
export async function fetchRelease(){return fetchPublicRelease(fetch);}
export function observeNotifications(onEntry,onOpen){
  if(!native)return()=>{};
  const received=Notifications.addNotificationReceivedListener(n=>onEntry(nativeEntry(n)));
  const response=Notifications.addNotificationResponseReceivedListener(r=>onOpen(nativeEntry(r.notification)));
  Notifications.getLastNotificationResponseAsync().then(r=>{if(r)onOpen(nativeEntry(r.notification));}).catch(()=>{});
  return()=>{received.remove();response.remove();};
}
export async function presentedNotifications(){return native?(await Notifications.getPresentedNotificationsAsync()).map(nativeEntry).filter(Boolean):[];}
