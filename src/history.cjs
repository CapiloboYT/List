const {normalizeItem}=require('./library.cjs');
const KEY='@animelist/history_v1';
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
function changes(before,after){
  const a=new Map(before.map((x,index)=>[x.id,{item:x,index}])),b=new Map(after.map((x,index)=>[x.id,{item:x,index}]));
  return [...new Set([...a.keys(),...b.keys()])].filter(id=>!same(a.get(id)?.item||null,b.get(id)?.item||null)).map(id=>({id,before:a.get(id)?.item||null,after:b.get(id)?.item||null,index:a.get(id)?.index??-1}));
}
function undo(current,entry){
  for(const x of entry.changes)if(!same(current.find(item=>item.id===x.id)||null,x.after))throw Error('Esta acción ya no coincide con los datos actuales.');
  let result=current.filter(item=>!entry.changes.some(x=>x.id===item.id));
  for(const x of [...entry.changes].filter(x=>x.before).sort((a,b)=>a.index-b.index))result.splice(Math.min(x.index,result.length),0,x.before);
  return result;
}
function createHistory(storage,changed=()=>{}){
  let data,queue=Promise.resolve();
  function write(fn){const job=queue.then(async()=>{if(!data){const raw=await storage.getItem(KEY);const parsed=raw?JSON.parse(raw):[];if(!Array.isArray(parsed))throw Error('El historial local no es válido.');data=parsed.map(entry=>{if(!Array.isArray(entry.changes))throw Error('El historial local no es válido.');return {...entry,changes:entry.changes.map(change=>({...change,before:change.before?normalizeItem(change.before,0):null,after:change.after?normalizeItem(change.after,0):null}))};});}const next=fn(data);await storage.setItem(KEY,JSON.stringify(next));data=next;changed(data);return data;});queue=job.catch(()=>{});return job;}
  return {load:()=>write(x=>x),record:(before,after,label,event=null)=>write(items=>{
    const diff=changes(before,after);if(!diff.length)return items;
    return [{id:`${Date.now()}-${Math.random().toString(36).slice(2)}`,at:Date.now(),label,changes:diff,event},...items].slice(0,20);
  }),pop:id=>write(items=>{if(items[0]?.id!==id)throw Error('Solo se puede deshacer la última acción.');return items.slice(1);}),clear:()=>write(()=>[])};
}
module.exports={KEY,changes,undo,createHistory};
