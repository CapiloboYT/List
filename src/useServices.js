import { useEffect,useRef,useState } from 'react';
import { AppState } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { KEY,DEFAULTS,normalizePreferences } from './preferences.cjs';
import { createInbox } from './inbox.cjs';
import { createHistory } from './history.cjs';
import { desiredReminders } from './reminderCore.cjs';
import { updateEntry } from './updates.cjs';
import { encode } from './library.cjs';
import { backupService,chooseBackupFolder,removeGitHubToken,fetchRelease,observeNotifications,presentedNotifications } from './platformServices';
import { reconcileReminders,setNotificationScope } from './notifications';
import config from '../app.json';
import {OWNER} from './cloudCore.cjs';
import * as NativeNotifications from 'expo-notifications';
const LEDGER='@animelist/notification_ledger_v1',INSTALLED='@animelist/installed_build_v1',CHECK='@animelist/update_check_v1';
export default function useServices(libraryRef,setNotice,onOpen){
  const [scope,setScope]=useState('guest'),scopeRef=useRef('guest');
  const scoped=useRef(null);
  function storageFor(owner){const key=k=>owner==='guest'?k:`${k}:scope:${owner}`;return {getItem:k=>AsyncStorage.getItem(key(k)),setItem:(k,v)=>AsyncStorage.setItem(key(k),v),removeItem:k=>AsyncStorage.removeItem(key(k))};}
  const [prefs,setPrefs]=useState(DEFAULTS),prefsRef=useRef(DEFAULTS);
  const [inbox,setInbox]=useState([]),[history,setHistory]=useState([]),[backups,setBackups]=useState([]);
  const [updateStatus,setUpdateStatus]=useState(''),[updateBusy,setUpdateBusy]=useState(false);
  const historyRef=useRef([]),openRef=useRef(onOpen);openRef.current=onOpen;
  const refs=useRef(null),initial=useRef(null),notificationQueue=useRef(Promise.resolve()),checking=useRef(false);
  const preferenceQueue=useRef(Promise.resolve());
  function services(owner){scoped.current=storageFor(owner);return {inbox:createInbox(scoped.current,{retention:()=>prefsRef.current.retentionDays,changed:items=>{if(scopeRef.current===owner)setInbox(items);}}),history:createHistory(scoped.current,items=>{if(scopeRef.current===owner){historyRef.current=items;setHistory(items);}}),backups:backupService(items=>{if(scopeRef.current===owner)setBackups(items);},scoped.current)};}
  async function initialize(){
    if(!initial.current)initial.current=(async()=>{
      const owner=await AsyncStorage.getItem(OWNER)||'guest';scopeRef.current=owner;setScope(owner);setNotificationScope(owner);refs.current=services(owner);
      try{const raw=await scoped.current.getItem(KEY);const next=normalizePreferences(raw?JSON.parse(raw):{});prefsRef.current=next;setPrefs(next);}catch{setNotice('No se pudieron leer los ajustes. Los originales se conservan.');}
      for(const [name,service] of Object.entries(refs.current))try{await service.load();}catch{setNotice(`No se pudo leer ${name==='inbox'?'la bandeja':name==='history'?'el historial':'el registro de copias'}. Tus series se conservan.`);}
      try{await removeGitHubToken();}catch{} // Discard any legacy credential; public checks never use it.
      const build=config.expo.android.versionCode;
      try{if(await scoped.current.getItem(INSTALLED)!==String(build)){
        await refs.current.inbox.add([{id:`installed:${build}`,at:Date.now(),readAt:null,type:'app',title:`AnimeList ${config.expo.version}`,body:'La app está actualizada. Consulta las novedades y la versión en Opciones → Acerca de.'}]);
        await scoped.current.setItem(INSTALLED,String(build));
      }}catch{}
    })().catch(error=>{initial.current=null;throw error;});
    return initial.current;
  }
  async function ingest(entry,read=false){
    if(!entry)return;await initialize();if((entry.scope||'guest')!==scopeRef.current)return;
    try{await refs.current.inbox.add([entry]);if(read){await refs.current.inbox.read(entry.id);if(entry.seriesId)openRef.current(entry.seriesId);}}catch{setNotice('No se pudo guardar una notificación en la bandeja.');}
  }
  useEffect(()=>{
    let active=true,stop=()=>{};
    initialize().then(()=>{if(active)stop=observeNotifications(n=>ingest(n),n=>ingest(n,true));}).catch(()=>{});
    const timer=setInterval(()=>{if(AppState.currentState==='active')refs.current?.inbox.load().catch(()=>{});},60000);
    return()=>{active=false;stop();clearInterval(timer);};
  },[]);
  function syncNotifications(library){
    const snapshot=JSON.parse(JSON.stringify(library)),owner=scopeRef.current;
    const job=notificationQueue.current.then(async()=>{
      await initialize();if(owner!==scopeRef.current)return;const store=scoped.current,services=refs.current;
      let ledger=[];try{const raw=JSON.parse(await store.getItem(LEDGER)||'[]');if(Array.isArray(raw))ledger=raw;}catch{}
      // Reconstruct due local reminders after the app was closed. Times are the planned times,
      // independent of Android battery delays. Actual OS deliveries use the same deduplication ID.
      await services.inbox.add(ledger.filter(x=>x&&Number.isFinite(x.time)&&x.time<=Date.now()).map(x=>({id:`reminder:${x.id}:${x.time}`,type:'reminder',at:x.time,readAt:null,title:x.title,body:x.label,seriesId:x.seriesId||null})));
      if(owner!==scopeRef.current)return;await reconcileReminders(snapshot);if(owner!==scopeRef.current)return;
      await store.setItem(LEDGER,JSON.stringify(desiredReminders(snapshot,Date.now())));
      try{await refs.current.inbox.add((await presentedNotifications()).filter(x=>(x.scope||'guest')===scopeRef.current));}catch{}
    });notificationQueue.current=job.catch(()=>{});return job;
  }
  function updatePrefs(patch){
    const job=preferenceQueue.current.then(async()=>{
      const previous=prefsRef.current,next=normalizePreferences({...previous,...patch});
      await scoped.current.setItem(KEY,JSON.stringify(next));prefsRef.current=next;setPrefs(next);
      await refs.current.inbox.load();
      if(next.autoBackup&&!previous.autoBackup)try{await refs.current.backups.auto(encode(libraryRef.current),next);}catch{setNotice('Ajustes guardados. La copia automática no pudo crearse; revisa la carpeta en Copias.');}
    });preferenceQueue.current=job.catch(()=>{});return job;
  }
  async function afterChange(before,next,{label='Cambios en la biblioteca',event=null,restoring=false,undo=false}={}){
    try{if(restoring)await refs.current.history.clear();else if(!undo)await refs.current.history.record(before,next,label,event);}catch{setNotice('Biblioteca guardada. No se pudo actualizar el historial para deshacer.');}
    try{await refs.current.backups.auto(encode(next),prefsRef.current);}catch{setNotice('Biblioteca guardada. Falló la copia automática; revisa Opciones → Copias.');}
  }
  async function checkUpdates(force=false){
    if(checking.current)return;
    await initialize();if(checking.current||(!force&&!prefsRef.current.checkUpdates))return;
    checking.current=true;setUpdateBusy(true);
    try{
      const last=Number(await AsyncStorage.getItem(CHECK))||0;
      if(!force&&Date.now()-last<6*3600000)return;
      const info=await fetchRelease(),entry=updateEntry(info,config.expo.android.versionCode);
      if(entry)await refs.current.inbox.add([entry]);
      setUpdateStatus(!info?'La publicación no tiene metadatos de actualización verificables.':entry?`Actualización ${info.version} disponible en la bandeja.`:'Tienes la versión publicada más reciente.');
      await AsyncStorage.setItem(CHECK,String(Date.now()));
    }catch{setUpdateStatus('No se pudieron consultar las actualizaciones. Revisa la conexión e inténtalo más tarde.');}
    finally{checking.current=false;setUpdateBusy(false);}
  }
  async function refresh(){await initialize();await refs.current.inbox.load();await checkUpdates();try{if(prefsRef.current.backupFrequency==='daily')await refs.current.backups.auto(encode(libraryRef.current),prefsRef.current);}catch{setNotice('No se pudo crear la copia automática. Revisa la carpeta en Copias.');}}
  async function selectFolder(){const folder=await chooseBackupFolder();if(folder)await updatePrefs({backupFolder:folder});}
  async function changeScope(){await initialize();await notificationQueue.current;await preferenceQueue.current;try{await NativeNotifications.dismissAllNotificationsAsync();}catch{};setInbox([]);setHistory([]);historyRef.current=[];setBackups([]);setPrefs(DEFAULTS);prefsRef.current=DEFAULTS;initial.current=null;await initialize();}
  return {scope,scopeRef,changeScope,prefs,prefsRef,inbox,history,historyRef,backups,updateStatus,updateBusy,initialize,syncNotifications,updatePrefs,afterChange,checkUpdates,refresh,selectFolder,
    markRead:id=>refs.current.inbox.read(id),markAllRead:()=>refs.current.inbox.readAll(),removeNotification:id=>refs.current.inbox.remove(id),clearNotifications:()=>refs.current.inbox.clear(),
    popHistory:id=>refs.current.history.pop(id),
    createBackup:(raw,kind='manual')=>refs.current.backups.create(raw,{kind,folder:kind==='before-restore'?null:prefsRef.current.backupFolder,keep:prefsRef.current.backupKeep}),
    autoBackup:()=>refs.current.backups.auto(encode(libraryRef.current),prefsRef.current)
  };
}
