import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as FileSystem from 'expo-file-system/legacy';
import * as SecureStore from 'expo-secure-store';
import * as Notifications from 'expo-notifications';
import { createBackups } from './backups.cjs';
import { nativeEntry } from './inbox.cjs';
import { API,releaseInfo } from './updates.cjs';
export const TOKEN_KEY='animelist.github.readonly';
const native=Platform.OS!=='web';
export function backupService(changed){
  return createBackups(AsyncStorage,{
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
export async function getGitHubToken(){return native?SecureStore.getItemAsync(TOKEN_KEY):null;}
export async function saveGitHubToken(token){
  if(!native)throw Error('Conecta GitHub desde la app Android.');
  if(!token.trim()||token.length>2048)throw Error('Credencial no válida.');
  // Validate read access before retaining the credential. Never log or put it in backups.
  await fetchRelease(token.trim());
  await SecureStore.setItemAsync(TOKEN_KEY,token.trim());
}
export async function removeGitHubToken(){if(native)await SecureStore.deleteItemAsync(TOKEN_KEY);}
export async function fetchRelease(token){
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),15000);
  try{
    const response=await fetch(API,{signal:controller.signal,headers:{Accept:'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28',...(token?{Authorization:`Bearer ${token}`}:{})}});
    if(response.status===401||response.status===404)throw Error('No hay acceso a las publicaciones privadas. Configura una credencial de GitHub con Contents: lectura para CapiloboYT/List.');
    if(!response.ok)throw Error('No se pudo consultar GitHub. Revisa la conexión o inténtalo más tarde.');
    const raw=await response.json();return releaseInfo(raw);
  }finally{clearTimeout(timer);}
}
export function observeNotifications(onEntry,onOpen){
  if(!native)return()=>{};
  const received=Notifications.addNotificationReceivedListener(n=>onEntry(nativeEntry(n)));
  const response=Notifications.addNotificationResponseReceivedListener(r=>onOpen(nativeEntry(r.notification)));
  Notifications.getLastNotificationResponseAsync().then(r=>{if(r)onOpen(nativeEntry(r.notification));}).catch(()=>{});
  return()=>{received.remove();response.remove();};
}
export async function presentedNotifications(){return native?(await Notifications.getPresentedNotificationsAsync()).map(nativeEntry).filter(Boolean):[];}
