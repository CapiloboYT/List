import 'react-native-url-polyfill/auto';
import {Platform} from 'react-native';
import {createClient} from '@supabase/supabase-js';
import * as SecureStore from 'expo-secure-store';
import * as Crypto from 'expo-crypto';
import {createSecureStorage} from './cloudCore.cjs';
import {CLOUD_URL,CLOUD_KEY,AUTH_CALLBACK} from './cloudConfig';
if(Platform.OS!=='web'){
 const crypto=globalThis.crypto||{};
 if(!crypto.getRandomValues)crypto.getRandomValues=value=>Crypto.getRandomValues(value);
 if(!crypto.randomUUID)crypto.randomUUID=()=>Crypto.randomUUID();
 if(!crypto.subtle)crypto.subtle={digest:(algorithm,data)=>Crypto.digest(typeof algorithm==='string'?algorithm:algorithm.name,data)};
 globalThis.crypto=crypto;
}
const memory=new Map();
const storage=Platform.OS==='web'?{getItem:async key=>memory.get(key)||null,setItem:async(key,v)=>{memory.set(key,v);},removeItem:async key=>{memory.delete(key);}}:createSecureStorage(SecureStore);
async function timedFetch(url,options={}){const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),15000);const abort=()=>controller.abort();options.signal?.addEventListener('abort',abort);try{return await fetch(url,{...options,signal:controller.signal});}finally{clearTimeout(timer);options.signal?.removeEventListener('abort',abort);}}
export const supabase=createClient(CLOUD_URL,CLOUD_KEY,{auth:{storage,storageKey:'animelist-session',persistSession:true,autoRefreshToken:true,detectSessionInUrl:false,flowType:'pkce'},global:{fetch:timedFetch}});
export {AUTH_CALLBACK};
export async function clearSessionStorage(){supabase.auth.stopAutoRefresh();try{await supabase.auth.signOut({scope:'local'});}catch{}for(const key of ['animelist-session','animelist-session-code-verifier','animelist-session-user'])await storage.removeItem(key).catch(()=>{});}
export function authMessage(error){const text=String(error?.message||'');if(text==='SESSION_CHANGED')return 'La cuenta cambió. Se detuvo la sincronización de la sesión anterior.';if(text==='CLOUD_CHANGED')return 'La nube cambió mientras sincronizábamos. Reintenta para revisar los cambios más recientes.';if(/invalid login/i.test(text))return 'El correo o la contraseña no son correctos.';if(/email not confirmed/i.test(text))return 'Confirma tu correo antes de iniciar sesión.';if(/rate|too many|security purposes/i.test(text))return 'Se han solicitado demasiados correos o intentos. Espera e inténtalo más tarde.';if(/not authorized|email address.*not.*allowed/i.test(text))return 'Supabase no permite enviar correo a esa dirección. El creador debe configurar el servicio SMTP.';if(/registered/i.test(text))return 'Ese correo ya tiene una cuenta. Prueba a iniciar sesión.';if(/fetch|network|abort|timeout/i.test(text))return 'No se pudo conectar. Tus datos locales se conservan.';return 'No se pudo completar la operación. Revisa los datos y la configuración de Supabase.';}
export async function readCloud(userId){const {data,error}=await supabase.from('libraries').select('items,revision,updated_at').eq('user_id',userId).maybeSingle();if(error)throw error;return data?{items:data.items,revision:data.revision,at:data.updated_at}:{items:[],revision:0,at:null};}
export async function writeCloud(userId,items,revision){const query=revision?supabase.from('libraries').update({items}).eq('user_id',userId).eq('revision',revision):supabase.from('libraries').insert({user_id:userId,items});const {data,error}=await query.select('items,revision,updated_at').maybeSingle();if(error){if(error.code==='23505')return null;throw error;}return data?{items:data.items,revision:data.revision,at:data.updated_at}:null;}
