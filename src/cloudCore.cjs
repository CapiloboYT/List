const {normalizeLibrary,normalizeItem,encode,V2_KEY}=require('./library.cjs');
const OWNER='@animelist/cloud_owner_v1',JOURNAL='@animelist/cloud_switch_v1',scopeKey=owner=>`@animelist/cloud_library:${owner}`,baseKey=owner=>`@animelist/cloud_base:${owner}`;
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
function mergeLibraries(base,local,remote,prefer='local'){
 const conflicts=[],aliases=new Map(),ambiguous=new Set();for(const list of [base,remote,local]){const seen=new Set();for(const x of list)if(x.aniListId){if(seen.has(x.aniListId))ambiguous.add(x.aniListId);seen.add(x.aniListId);}}for(const list of [base,remote,local])for(const x of list)if(x.aniListId&&!ambiguous.has(x.aniListId)&&!aliases.has(x.aniListId))aliases.set(x.aniListId,x.id);
 const alias=list=>list.map(x=>aliases.has(x.aniListId)?{...x,id:aliases.get(x.aniListId)}:x);
 function merge(b,l,r,path,title){
  if(same(l,r))return l;if(same(l,b))return r;if(same(r,b))return l;
  const key=path.split('/').pop();
  if(key==='addedAt')return Math.min(...[l,r].filter(x=>Number.isFinite(x)&&x>0),Infinity)===Infinity?0:Math.min(...[l,r].filter(x=>Number.isFinite(x)&&x>0));
  if(key==='lastWatchedAt')return Math.max(l||0,r||0);
  if(key==='lists'&&Array.isArray(l)&&Array.isArray(r)){const old=b||[];return [...new Set([...l,...r,...old])].filter(x=>{const bb=old.includes(x),ll=l.includes(x),rr=r.includes(x);return ll===bb?rr:ll;});}
  if((key==='library'||key==='seasons')&&Array.isArray(l)&&Array.isArray(r)){
   const old=new Map((b||[]).map(x=>[x.id,x])),left=new Map(l.map(x=>[x.id,x])),right=new Map(r.map(x=>[x.id,x]));return [...new Set([...left.keys(),...right.keys(),...old.keys()])].map(id=>merge(old.get(id),left.get(id),right.get(id),`${path}/${id}`,key==='library'?(left.get(id)||right.get(id)||old.get(id)).title:title)).filter(Boolean);
  }
  const object=x=>x&&typeof x==='object'&&!Array.isArray(x);
  if(object(l)&&object(r)&&(!b||object(b))){const value={};for(const k of new Set([...Object.keys(b||{}),...Object.keys(l),...Object.keys(r)])){const v=merge(b?.[k],l[k],r[k],`${path}/${k}`,title);if(v!==undefined)value[k]=v;}if(value.seasons&&!value.seasons.length){conflicts.push({title,field:'Temporadas'});value.seasons=(prefer==='local'?l:r).seasons;}return value;}
  const fields={episodesWatched:'Episodios vistos',totalEpisodes:'Total de episodios',score:'Nota',status:'Estado',title:'Título',synopsis:'Sinopsis',date:'Fecha de estreno',time:'Hora del aviso',favorite:'Favorito',name:'Nombre de temporada'};
  conflicts.push({title:title||'Serie',field:fields[key]||'Datos de la ficha'});return prefer==='local'?l:r;
 }
 return {items:normalizeLibrary(merge(alias(base),alias(local),alias(remote),'library','')),conflicts};
}
function createVault(storage){
 async function recover(){const raw=await storage.getItem(JOURNAL);if(!raw)return;const job=JSON.parse(raw);normalizeLibrary(JSON.parse(job.next).library);await storage.setItem(V2_KEY,job.next);await storage.setItem(OWNER,job.owner);await storage.removeItem(JOURNAL);}
 return {recover,owner:async()=>await storage.getItem(OWNER)||'guest',snapshot:async owner=>{const raw=await storage.getItem(scopeKey(owner));return raw?normalizeLibrary(JSON.parse(raw).library):null;},swap:async(owner,current,next)=>{const previous=await storage.getItem(OWNER)||'guest';await storage.setItem(scopeKey(previous),encode(current));const old=await storage.getItem(scopeKey(owner));if(old)await storage.setItem(scopeKey(owner)+':previous',old);const encoded=encode(next);await storage.setItem(JOURNAL,JSON.stringify({owner,next:encoded}));await storage.setItem(V2_KEY,encoded);await storage.setItem(OWNER,owner);await storage.removeItem(JOURNAL);},base:async owner=>{const raw=await storage.getItem(baseKey(owner));if(!raw)return null;const b=JSON.parse(raw);return {...b,items:normalizeLibrary(b.items)};},saveBase:(owner,value)=>storage.setItem(baseKey(owner),JSON.stringify(value))};
}
function createSecureStorage(secure,prefix='animelist.auth'){
 let queue=Promise.resolve();const slot=key=>prefix+'.'+String(key).replace(/[^a-zA-Z0-9._-]/g,c=>'_'+c.charCodeAt(0).toString(16)+'_');
 const metadata=raw=>{const m=JSON.parse(raw);if(!Number.isInteger(m.count)||m.count<1||m.count>40||typeof m.id!=='string')throw Error('Sesión guardada no válida.');return m;};
 return {getItem:async key=>{await queue;const root=slot(key),raw=await secure.getItemAsync(root+'.manifest');if(!raw)return null;const m=metadata(raw),parts=await Promise.all(Array.from({length:m.count},(_,i)=>secure.getItemAsync(root+'.'+m.id+'.'+i)));if(parts.some(x=>x==null))throw Error('No se pudo leer la sesión guardada.');return parts.join('');},setItem:(key,value)=>{const job=queue.then(async()=>{const parts=[];let part='',bytes=0;for(const char of value){const code=char.codePointAt(0),size=code<128?1:code<2048?2:code<65536?3:4;if(bytes+size>1800){parts.push(part);part='';bytes=0;}part+=char;bytes+=size;}parts.push(part);if(parts.length>40)throw Error('Sesión demasiado grande.');const root=slot(key),manifest=root+'.manifest',previous=await secure.getItemAsync(manifest),id=Date.now().toString()+Math.random().toString(36).slice(2,8),count=parts.length;for(let i=0;i<count;i++)await secure.setItemAsync(root+'.'+id+'.'+i,parts[i]);await secure.setItemAsync(manifest,JSON.stringify({id,count}));if(previous){const old=metadata(previous);for(let i=0;i<old.count;i++)await secure.deleteItemAsync(root+'.'+old.id+'.'+i).catch(()=>{});}});queue=job.catch(()=>{});return job;},removeItem:key=>{const job=queue.then(async()=>{const root=slot(key),previous=await secure.getItemAsync(root+'.manifest');await secure.deleteItemAsync(root+'.manifest');if(previous){const old=metadata(previous);for(let i=0;i<old.count;i++)await secure.deleteItemAsync(root+'.'+old.id+'.'+i).catch(()=>{});}});queue=job.catch(()=>{});return job;}};
}
module.exports={OWNER,createVault,mergeLibraries,createSecureStorage,same};
