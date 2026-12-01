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
module.exports={API,releaseInfo,updateEntry};
