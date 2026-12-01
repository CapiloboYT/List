const { decode,progress }=require('./library.cjs');
const KEY='@animelist/backups_v1';
function inspectBackup(raw){
  const library=decode(raw),value=JSON.parse(raw);
  return {library,appVersion:typeof value?.appVersion==='string'&&/^\d+\.\d+\.\d+$/.test(value.appVersion)?value.appVersion:null,at:!Array.isArray(value)&&Number.isFinite(Date.parse(value.exportedAt))?Date.parse(value.exportedAt):null,
    counts:{series:library.length,favorites:library.filter(x=>x.favorite).length,lists:new Set(library.flatMap(x=>x.lists.map(n=>n.toLocaleLowerCase('es')))).size,episodes:library.reduce((n,x)=>n+progress(x),0)}};
}
function createBackups(storage,fs,changed=()=>{}){
  let items,queue=Promise.resolve();
  async function load(){if(!items){const raw=await storage.getItem(KEY);const parsed=raw?JSON.parse(raw):[];if(!Array.isArray(parsed))throw Error('El registro de copias no es válido.');items=parsed.filter(x=>x&&Number.isFinite(x.at)&&typeof x.uri==='string'&&/^AnimeList-(manual|auto|before-restore)-[\da-z-]+\.json$/.test(x.name));}return items;}
  async function create(raw,{kind='manual',folder=null,keep=10,now=Date.now()}={}){
    const summary=inspectBackup(raw);if(!['manual','auto','before-restore'].includes(kind))throw Error('Tipo de copia no válido.');
    const job=queue.then(async()=>{
      const current=await load(),id=`${now}-${Math.random().toString(36).slice(2,8)}`,name=`AnimeList-${kind}-${id}.json`;
      const uri=await fs.save(raw,name,folder);
      const item={id,name,uri,at:now,kind,counts:summary.counts};
      const all=[item,...current],retained=all.slice(0,keep);
      await storage.setItem(KEY,JSON.stringify(retained));items=retained;changed(items);
      // Only remove files recorded as created by this manager, never arbitrary imported paths.
      for(const old of all.slice(keep))await fs.remove(old.uri,old.name).catch(()=>{});
      return item;
    });queue=job.catch(()=>{});return job;
  }
  return {load:async()=>{const result=await load();changed(result);return result;},create,
    auto:async(raw,prefs,now=Date.now())=>{
      if(!prefs.autoBackup)return null;
      const current=await load();
      if(prefs.backupFrequency==='daily'&&current.some(x=>x.kind==='auto'&&now-x.at<86400000))return null;
      return create(raw,{kind:'auto',folder:prefs.backupFolder,keep:prefs.backupKeep,now});
    }};
}
module.exports={KEY,inspectBackup,createBackups};
