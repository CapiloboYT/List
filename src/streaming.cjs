const {splitGenres}=require('./organization.cjs');
const {continueWatching}=require('./collection.cjs');
const fold=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLocaleLowerCase('es');
function streamRows(items){
 const statusNames={Pendiente:'Para ver',Viendo:'Viendo actualmente',Completado:'Completadas',Abandonado:'Abandonadas'},fixed=new Map(Object.keys(statusNames).map(key=>[key,{id:`status:${key}`,title:statusNames[key],items:[]}])),favorites={id:'favorites',title:'Favoritas',items:[]},lists=new Map(),genres=new Map();
 function add(map,prefix,title,item){const key=fold(title);if(!map.has(key))map.set(key,{id:`${prefix}:${key}`,title,items:[]});const row=map.get(key);if(row.items[row.items.length-1]?.id!==item.id)row.items.push(item);}
 for(const item of items){fixed.get(item.status)?.items.push(item);if(item.favorite)favorites.items.push(item);for(const name of item.lists||[])add(lists,'list',name,item);for(const name of splitGenres(item.genre))add(genres,'genre',name,item);}
 const watching=continueWatching(items),byName=(a,b)=>a.title.localeCompare(b.title,'es');
 return [{id:'continue',title:'Continuar viendo',items:watching},fixed.get('Pendiente'),fixed.get('Viendo'),favorites,...[...lists.values()].sort(byName),fixed.get('Completado'),fixed.get('Abandonado'),...[...genres.values()].sort(byName)].filter(row=>row.items.length);
}
function rowGeometry(width){const viewport=Math.max(240,Number(width)||360),inset=18,gap=10,peek=.18,full=Math.max(2,Math.floor((viewport-inset)/160)),card=(viewport-inset-full*gap)/(full+peek);return {viewport,inset,gap,peek,full,card,interval:card+gap};}
function rowNaturalEnd(count,g){return Math.max(0,count*g.card+Math.max(0,count-1)*g.gap+g.inset*2-g.viewport);}
function rowMaxOffset(count,g){const end=rowNaturalEnd(count,g);return end>0?Math.ceil(end/g.interval)*g.interval:0;}
function rowTarget(offset,direction,count,g){const index=Math.round(Math.max(0,offset)/g.interval),step=Math.max(1,g.full-1);return Math.max(0,Math.min(rowMaxOffset(count,g),(index+direction*step)*g.interval));}
module.exports={streamRows,rowGeometry,rowNaturalEnd,rowMaxOffset,rowTarget};
