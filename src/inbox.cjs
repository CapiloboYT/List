const KEY = '@animelist/inbox_v1';
function cleanState(raw) {
  return { entries: Array.isArray(raw?.entries) ? raw.entries.filter(x => x && typeof x.id==='string' && typeof x.title==='string' && Number.isFinite(x.at)).map(x=>({...x,readAt:Number.isFinite(x.readAt)?x.readAt:null})) : [], removed: raw?.removed && typeof raw.removed==='object' && !Array.isArray(raw.removed) ? raw.removed : {} };
}
function prune(state, days, now) {
  if(days==null)return state;
  const cutoff=now-days*86400000;
  return {...state,entries:state.entries.filter(x=>x.at>=cutoff),removed:{...state.removed,...Object.fromEntries(state.entries.filter(x=>x.at<cutoff).map(x=>[x.id,now]))}};
}
function nativeEntry(notification) {
  const r=notification?.request;
  if(!r?.identifier)return null;
  const planned=Number(r.content?.data?.time);
  const at=Number.isFinite(planned)&&planned>0?planned:Number(notification.date)||Date.now();
  return {id:`reminder:${r.identifier}:${at}`,title:r.content?.title||'Recordatorio de AnimeList',body:r.content?.body||'',at,readAt:null,type:'reminder',scope:r.content?.data?.scope||'guest',seriesId:r.content?.data?.seriesId||null};
}
function createInbox(storage, { retention=()=>30, changed=()=>{} }={}) {
  let state,queue=Promise.resolve();
  function mutate(fn,now=Date.now()) {
    const job=queue.then(async()=>{
      if(!state){const raw=await storage.getItem(KEY);state=raw?cleanState(JSON.parse(raw)):cleanState({});}
      const next=prune(fn(prune(state,retention(),now)),retention(),now);
      await storage.setItem(KEY,JSON.stringify(next));state=next;changed([...state.entries].sort((a,b)=>b.at-a.at));return state;
    });queue=job.catch(()=>{});return job;
  }
  return {
    load:()=>mutate(s=>s),
    add:(entries,now=Date.now())=>mutate(s=>{
      const map=new Map(s.entries.map(x=>[x.id,x]));
      for(const entry of entries.filter(Boolean))if(!map.has(entry.id)&&!s.removed[entry.id]&&typeof entry.id==='string'&&Number.isFinite(entry.at))map.set(entry.id,{...entry,readAt:entry.readAt||null});
      return {...s,entries:[...map.values()]};
    },now),
    read:(id,now=Date.now())=>mutate(s=>({...s,entries:s.entries.map(x=>x.id===id?{...x,readAt:x.readAt||now}:x)}),now),
    readAll:(now=Date.now())=>mutate(s=>({...s,entries:s.entries.map(x=>({...x,readAt:x.readAt||now}))}),now),
    remove:(id,now=Date.now())=>mutate(s=>({...s,entries:s.entries.filter(x=>x.id!==id),removed:{...s.removed,[id]:now}}),now),
    clear:(now=Date.now())=>mutate(s=>({entries:[],removed:{...s.removed,...Object.fromEntries(s.entries.map(x=>[x.id,now]))}}),now)
  };
}
module.exports={KEY,cleanState,prune,nativeEntry,createInbox};
