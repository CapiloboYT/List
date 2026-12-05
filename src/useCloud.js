import {useEffect,useRef,useState} from 'react';
import {AppState,Linking} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {normalizeLibrary} from './library.cjs';
import {createVault,mergeLibraries,same} from './cloudCore.cjs';
import {supabase,AUTH_CALLBACK,authMessage,readCloud,writeCloud,clearSessionStorage} from './cloudClient';
export const accountVault=createVault(AsyncStorage);
export default function useCloud(ready,libraryRef,callbacks){
 const [state,setState]=useState({phase:'boot',user:null,status:'',error:'',lastSync:null,choice:null,conflict:null,recovery:false,name:''});
 const stateRef=useRef(state);stateRef.current=state;const options=useRef(callbacks);options.current=callbacks;
 const epoch=useRef(0),handledCodes=useRef(new Set());
 const busyRef=useRef(false),sessionRef=useRef(null),ownerRef=useRef('guest'),queue=useRef(Promise.resolve()),timer=useRef(null),mounted=useRef(true);
 function guard(version,userId){if(version!==epoch.current||(sessionRef.current?.user.id||null)!==(userId||null))throw Error('SESSION_CHANGED');}
 const patch=value=>{stateRef.current={...stateRef.current,...value};if(mounted.current)setState(stateRef.current);};
 function serial(fn){const job=queue.current.then(async()=>{busyRef.current=true;patch({busy:true,error:''});try{return await fn();}catch(e){patch({phase:['boot','switching'].includes(stateRef.current.phase)?'locked':stateRef.current.phase,error:authMessage(e),status:'No se completó la operación. Los datos locales se conservan.'});throw Error(authMessage(e));}finally{busyRef.current=false;patch({busy:false});}});queue.current=job.catch(()=>{});return job;}
 async function switchTo(owner,items){patch({phase:'switching'});await options.current.applyAccount(owner,normalizeLibrary(items));ownerRef.current=owner;}
 async function handleSession(session,event){
  if(event!=='BOOT'&&(sessionRef.current?.user.id||null)!==(session?.user.id||null))return;
  sessionRef.current=session;const user=session?.user,version=epoch.current;
  if(!user){if(ownerRef.current!=='guest')await switchTo('guest',await accountVault.snapshot('guest')||[]);guard(version,null);patch({phase:'local',user:null,name:'',choice:null,conflict:null,recovery:false,status:'Modo local. No hay una cuenta conectada.'});return;}
  patch({user,recovery:event==='PASSWORD_RECOVERY'||stateRef.current.recovery});
  const {data:profile,error:profileError}=await supabase.from('profiles').select('display_name').eq('id',user.id).maybeSingle();if(profileError&&ownerRef.current!==user.id)throw profileError;guard(version,user.id);patch({name:profile?.display_name||''});
  if(ownerRef.current===user.id){const base=await accountVault.base(user.id);patch({phase:'ready',choice:null,lastSync:base?.syncedAt||base?.at||null});return;}
  if(ownerRef.current!=='guest')await switchTo('guest',await accountVault.snapshot('guest')||[]);
  const cached=await accountVault.snapshot(user.id),remote=await readCloud(user.id);remote.items=normalizeLibrary(remote.items);
  guard(version,user.id);patch({phase:'setup',choice:{localCount:(cached||libraryRef.current).length,remoteCount:remote.items.length,cached:!!cached},status:'Elige cómo conectar la biblioteca a esta cuenta.'});
 }
 async function initialize(){
  await accountVault.recover();await options.current.recoverActive();ownerRef.current=await accountVault.owner();const {data,error}=await supabase.auth.getSession();if(error)throw error;await handleSession(data.session,'BOOT');

 }
 useEffect(()=>{if(!ready)return;mounted.current=true;serial(initialize).then(()=>{if(stateRef.current.phase==='ready')sync().catch(()=>{});}).catch(()=>patch({phase:'locked'}));
  const auth=supabase.auth.onAuthStateChange((event,session)=>{if(event==='INITIAL_SESSION')return;const oldId=sessionRef.current?.user.id||null,newId=session?.user.id||null;if(oldId!==newId){epoch.current++;patch({phase:'switching'});}sessionRef.current=session;setTimeout(()=>{if(mounted.current)serial(()=>handleSession(session,event)).catch(()=>patch({phase:'locked'}));},0);});
  const sub=AppState.addEventListener('change',value=>{if(value==='active'){supabase.auth.startAutoRefresh();if(stateRef.current.phase==='ready')sync().catch(()=>{});}else supabase.auth.stopAutoRefresh();});
  const stop=Linking.addEventListener('url',event=>callback(event.url));Linking.getInitialURL().then(url=>{if(url)callback(url);}).catch(()=>{});
  return()=>{mounted.current=false;clearTimeout(timer.current);auth.data.subscription.unsubscribe();sub.remove();stop.remove();supabase.auth.stopAutoRefresh();};
 },[ready]);
 async function callback(url){let code;try{const parsed=new URL(url);if(`${parsed.protocol}//${parsed.host}${parsed.pathname}`!==AUTH_CALLBACK)return;if(parsed.searchParams.get('error'))throw Error('Auth callback');code=parsed.searchParams.get('code');if(!code||handledCodes.current.has(code))return;handledCodes.current.add(code);const {error}=await supabase.auth.exchangeCodeForSession(code);if(error)throw error;if(parsed.searchParams.get('type')==='recovery')patch({recovery:true});}catch{if(code)handledCodes.current.delete(code);patch({error:'No se pudo completar el enlace. Ábrelo en el mismo dispositivo donde lo solicitaste; si ya confirmaste el correo, intenta iniciar sesión.'});}}
 async function connect(mode,prefer){return serial(async()=>{
  const user=sessionRef.current?.user,version=epoch.current;if(!user)throw Error('Invalid login');const remote=await readCloud(user.id);remote.items=normalizeLibrary(remote.items);guard(version,user.id);
  const cached=await accountVault.snapshot(user.id),local=ownerRef.current===user.id?libraryRef.current:(cached||libraryRef.current),base=await accountVault.base(user.id);
  guard(version,user.id);const merged=mode==='cloud'?{items:remote.items,conflicts:[]}:mergeLibraries(base?.items||[],local,remote.items,prefer);
  if(merged.conflicts.length&&!prefer){patch({conflict:{stage:'setup',mode,entries:merged.conflicts}});return;}
  let saved=remote;
  if(!same(merged.items,remote.items)){saved=await writeCloud(user.id,merged.items,remote.revision);if(!saved)throw Error('CLOUD_CHANGED');}
  guard(version,user.id);saved.items=normalizeLibrary(saved.items);await switchTo(user.id,saved.items);guard(version,user.id);await accountVault.saveBase(user.id,{...saved,syncedAt:new Date().toISOString()});patch({phase:'ready',choice:null,conflict:null,lastSync:new Date().toISOString(),status:'Biblioteca conectada y sincronizada.'});
 });}
 function sync(prefer){if(stateRef.current.phase!=='ready'||busyRef.current)return Promise.resolve();return serial(async()=>{
  const user=sessionRef.current?.user,version=epoch.current;if(!user||ownerRef.current!==user.id)return;
  const base=await accountVault.base(user.id),remote=await readCloud(user.id);remote.items=normalizeLibrary(remote.items);guard(version,user.id);if(!base){patch({phase:'setup',choice:{localCount:libraryRef.current.length,remoteCount:remote.items.length,cached:true}});return;}const local=libraryRef.current;
  const result=mergeLibraries(base.items,local,remote.items,prefer);
  if(result.conflicts.length&&!prefer){patch({conflict:{stage:'sync',entries:result.conflicts},status:'Hay cambios que necesitan tu decisión.'});return;}
  let saved=remote;if(!same(result.items,remote.items)){saved=await writeCloud(user.id,result.items,remote.revision);if(!saved)throw Error('CLOUD_CHANGED');}
  guard(version,user.id);saved.items=normalizeLibrary(saved.items);
  if(!same(local,saved.items)){const ok=await options.current.applyCloud(saved.items);if(!ok)throw Error('Network: no se pudo guardar en el dispositivo.');}
  guard(version,user.id);await accountVault.saveBase(user.id,{...saved,syncedAt:new Date().toISOString()});patch({conflict:null,lastSync:new Date().toISOString(),status:'Biblioteca sincronizada.'});
 });}
 function changed(){if(stateRef.current.phase!=='ready')return;patch({status:'Cambios pendientes de sincronizar.'});clearTimeout(timer.current);timer.current=setTimeout(()=>sync().catch(()=>{}),1500);}
 async function signIn(email,password){const {error}=await supabase.auth.signInWithPassword({email:email.trim(),password});if(error)throw Error(authMessage(error));}
 async function signUp(email,password){const {error}=await supabase.auth.signUp({email:email.trim(),password,options:{emailRedirectTo:AUTH_CALLBACK}});if(error)throw Error(authMessage(error));return 'Revisa tu correo y confirma la cuenta. Después vuelve a iniciar sesión.';}
 async function recover(email){const {error}=await supabase.auth.resetPasswordForEmail(email.trim(),{redirectTo:AUTH_CALLBACK});if(error)throw Error(authMessage(error));return 'Si el correo está registrado y Supabase permite el envío, recibirás un enlace de recuperación.';}
 async function password(value){const {error}=await supabase.auth.updateUser({password:value});if(error)throw Error(authMessage(error));patch({recovery:false,status:'Contraseña actualizada.'});}
 async function saveName(value){return serial(async()=>{const user=sessionRef.current?.user;if(!user)return;const {error}=await supabase.from('profiles').upsert({id:user.id,display_name:value.trim().slice(0,60),updated_at:new Date().toISOString()});if(error)throw error;patch({name:value.trim().slice(0,60),status:'Nombre de perfil guardado.'});});}
 async function signOut(){clearTimeout(timer.current);return serial(async()=>{const {error}=await supabase.auth.signOut({scope:'local'});if(error)throw error;if(sessionRef.current){epoch.current++;sessionRef.current=null;}await handleSession(null);});}
 async function goLocal(){return serial(async()=>{await clearSessionStorage();epoch.current++;sessionRef.current=null;await handleSession(null,'BOOT');});}
 return {...state,goLocal,busy:state.busy||false,busyRef,changed,signIn,signUp,recover,password,saveName,signOut,sync,connect,retry:()=>serial(initialize),resolve:prefer=>stateRef.current.conflict?.stage==='setup'?connect(stateRef.current.conflict.mode,prefer):sync(prefer),cancelConflict:()=>patch({conflict:null})};
}
