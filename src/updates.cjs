const API='https://api.github.com/repos/CapiloboYT/List/releases/latest';
function releaseInfo(raw){
  if(!raw||raw.draft||raw.prerelease)return null;
  const match=String(raw.body||'').match(/<!-- animelist-update:\s*(\{[^\n]*\})\s*-->/);
  if(!match)return null; // Legacy release tags are not reliable build/version metadata.
  let data;try{data=JSON.parse(match[1]);}catch{return null;}
  if(!/^\d+\.\d+\.\d+$/.test(data.version)||!Number.isInteger(data.build)||data.build<1)return null;
  if(raw.tag_name!==`v${data.version}`||!raw.assets?.some(x=>x.name==='AnimeList-Android.apk'&&x.state==='uploaded'&&x.size>0))return null;
  if(raw.html_url!==`https://github.com/CapiloboYT/List/releases/tag/v${data.version}`)return null;
  return {version:data.version,build:data.build,url:raw.html_url};
}
function updateEntry(info,installedBuild,now=Date.now()){
  return info&&info.build>installedBuild?{id:`update:${info.version}:${info.build}`,type:'update',title:`AnimeList ${info.version} disponible`,body:'Hay una nueva actualización. Abre la publicación de GitHub para descargar el APK.',url:info.url,at:now,readAt:null}:null;
}
async function fetchPublicRelease(fetcher){
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),15000);
  try{
    const response=await fetcher(API,{signal:controller.signal,headers:{Accept:'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28'}});
    if(response.status===403||response.status===429)throw Error('GitHub ha limitado temporalmente las consultas. Inténtalo más tarde.');
    if(response.status===404)throw Error('No hay una publicación pública disponible.');
    if(!response.ok)throw Error('No se pudieron consultar las actualizaciones.');
    return releaseInfo(await response.json());
  }finally{clearTimeout(timer);}
}
module.exports={API,releaseInfo,updateEntry,fetchPublicRelease};
