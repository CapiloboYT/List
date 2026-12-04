const ALL_GENRES = 'Todos los géneros';
const fold = value => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();
const translations = {
  action: 'Acción', accion: 'Acción', adventure: 'Aventura', aventura: 'Aventura',
  comedy: 'Comedia', comedia: 'Comedia', drama: 'Drama', fantasy: 'Fantasía', fantasia: 'Fantasía',
  horror: 'Terror', terror: 'Terror', mystery: 'Misterio', misterio: 'Misterio',
  romance: 'Romance', 'sci-fi': 'Ciencia ficción', 'ciencia ficcion': 'Ciencia ficción',
  'slice of life': 'Slice of life', sports: 'Deportes', deportes: 'Deportes',
  supernatural: 'Sobrenatural', sobrenatural: 'Sobrenatural', thriller: 'Thriller',
  psychological: 'Psicológico', psicologico: 'Psicológico', music: 'Música', musica: 'Música',
  mecha: 'Mecha', 'mahou shoujo': 'Magical girl', 'magical girl': 'Magical girl',
  ecchi: 'Ecchi', isekai: 'Isekai', 'sin clasificar': 'Sin clasificar'
};
function splitGenres(genre) {
  const parts = typeof genre === 'string' ? genre.split(/\s*[/,;|·]\s*/).filter(x => x.trim()) : [];
  return [...new Set((parts.length ? parts : ['Sin clasificar']).map(x => translations[fold(x)] || x.trim()))];
}
function availableGenres(library) {
  return [...new Set(library.flatMap(x => splitGenres(x.genre)))].sort((a,b) => a.localeCompare(b, 'es'));
}
function availableLists(library) {
  const found = new Map();
  for (const item of library) for (const name of item.lists || []) if (!found.has(fold(name))) found.set(fold(name), name);
  return [...found.values()].sort((a,b) => a.localeCompare(b, 'es'));
}
const titleCache=new WeakMap(),collator=new Intl.Collator('es');
function titleKey(item){const cached=titleCache.get(item);if(cached?.title===item.title)return cached.key;const key=fold(item.title);titleCache.set(item,{title:item.title,key});return key;}
function episodeTotal(item){return item.seasons.every(s=>Number.isFinite(s.totalEpisodes))?item.seasons.reduce((n,s)=>n+s.totalEpisodes,0):null;}
function filterLibrary(library,{status='Todos',genre=ALL_GENRES,query='',sort='alpha',favoriteOnly=false,list=null}={}){
 const search=fold(query);
 const result=library.filter(x=>(status==='Todos'||x.status===status)&&(genre===ALL_GENRES||splitGenres(x.genre).some(g=>fold(g)===fold(genre)))&&(!favoriteOnly||x.favorite)&&(!list||(x.lists||[]).some(name=>fold(name)===fold(list)))&&titleKey(x).includes(search));
 const counts=sort==='episodesDesc'||sort==='episodesAsc'?new Map(result.map(x=>[x,episodeTotal(x)])):null;
 return result.sort((a,b)=>{if(sort==='score'){const aa=a.score??-1,bb=b.score??-1;if(aa!==bb)return bb-aa;}
  if(sort==='newest'||sort==='oldest'){const aa=a.addedAt||0,bb=b.addedAt||0;if(!aa!==!bb)return aa?-1:1;if(aa!==bb)return sort==='newest'?bb-aa:aa-bb;}
  if(counts){const aa=counts.get(a),bb=counts.get(b);if((aa==null)!==(bb==null))return aa==null?1:-1;if(aa!==bb)return sort==='episodesDesc'?bb-aa:aa-bb;}
  return collator.compare(a.title,b.title);
 });
}
module.exports={ALL_GENRES,splitGenres,availableGenres,availableLists,filterLibrary,episodeTotal};
