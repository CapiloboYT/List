const { test } = require('node:test');
const assert = require('node:assert/strict');
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');
const Module = require('node:module');
const path = require('node:path');
const babel = require('@babel/core');
const { normalizeLibrary } = require('../src/library.cjs');
const originalLoad = Module._load, originalJS = Module._extensions['.js'];
const projectSrc = path.resolve(__dirname,'../src')+path.sep;
// Render the real screens with inert native controls. This verifies screen composition,
// not Android layout or native notification/file APIs, which require a device.
const primitive = tag => React.forwardRef(({ children, accessibilityLabel, disabled, value, ...props }, ref) => React.createElement(tag, { 'aria-label':accessibilityLabel, disabled, ...(tag==='input'?{defaultValue:value}:{}), ref }, children));
const observedLists=[];
const View=primitive('div'),Text=primitive('span'),Touch=primitive('button');
const native={View,Text,TouchableOpacity:Touch,Pressable:Touch,TextInput:primitive('input'),Image:primitive('img'),ScrollView:View,KeyboardAvoidingView:View,ActivityIndicator:View,
  Modal:({visible,children})=>visible?React.createElement('div',{role:'dialog'},children):null,
  FlatList:props=>{observedLists.push(props);const {data,renderItem,ListHeaderComponent,ListEmptyComponent}=props;return React.createElement('div',null,ListHeaderComponent,data.length?data.map((item,index)=>React.createElement(React.Fragment,{key:item.id},renderItem({item,index}))):ListEmptyComponent);},
  Switch:({value,accessibilityLabel})=>React.createElement('input',{type:'checkbox',defaultChecked:value,'aria-label':accessibilityLabel}),
  useWindowDimensions:()=>({width:360,height:800}),useColorScheme:()=> 'dark',Linking:{openURL:async()=>{}},StyleSheet:{create:x=>x},Platform:{OS:'android'},Alert:{alert(){}},
  Animated:{Value:class {constructor(value){this.value=value;}},View,timing:()=>({start(){}})} };
Module._load=function(name,parent,isMain){
  if(name==='@react-native-community/datetimepicker')return {DateTimePickerAndroid:{open(){}}};
  if(name==='@react-native-async-storage/async-storage')return {__esModule:true,default:{getItem:async()=>null,setItem:async()=>{}}};
  if(name==='react-native')return native;
  if(name==='react-native-safe-area-context')return{SafeAreaView:View,useSafeAreaInsets:()=>({top:0,bottom:0,left:0,right:0})};
  if(name==='expo-status-bar')return{StatusBar:()=>null};
  if(name==='@expo/vector-icons/Ionicons')return{__esModule:true,default:({name})=>React.createElement('span',{'data-icon':name})};
  if(parent?.filename.startsWith(projectSrc)&&name==='./notifications')return{requestReminders:async()=>false};
  if(parent?.filename.startsWith(projectSrc)&&name==='./offline')return{offlineSupported:true,coverCache:{get:async()=>null,cache:async()=>null}};
  return originalLoad.call(this,name,parent,isMain);
};
Module._extensions['.png']=(module)=>{module.exports=1;};
Module._extensions['.js']=(module,filename)=>{
  if(!filename.startsWith(projectSrc))return originalJS(module,filename);
  const result=babel.transformFileSync(filename,{babelrc:false,configFile:false,plugins:['@babel/plugin-transform-react-jsx','@babel/plugin-transform-modules-commonjs']});
  module._compile(result.code,filename);
};
const Home=require('../src/Home.js').default;
const library=normalizeLibrary([{id:'a',title:'Mi Anime',status:'Viendo',favorite:true,lists:['Para repetir'],episodesWatched:3,totalEpisodes:12}]);
function render(changes={}){
  observedLists.length=0;
  const base={svc:{prefs:require('../src/preferences.cjs').DEFAULTS,inbox:[],history:[],backups:[]},pendingImport:null,library,busy:false,notice:'',tab:'Biblioteca',filter:'Todos',genreFilter:'Todos los géneros',sort:'alpha',favoriteOnly:false,listFilter:null,organizeOpen:false,query:'',results:[],searching:false,searchError:'',selectedItem:null,draft:null,listText:'',linkTarget:null,coverProgress:null,coverMessage:'',cancelCovers:{current:false},searchId:{current:0},libraryRef:{current:library}};
  const controller=new Proxy({...base,...changes},{get:(target,key)=>key in target?target[key]:()=>{}});
  return renderToStaticMarkup(React.createElement(Home,{c:controller}));
}
test('main screen has bottom library search and no inline search box or old add/copies buttons',()=>{
  const html=render();assert.match(html,/aria-label="Buscar en mi biblioteca"/);assert.match(html,/aria-label="Inicio, volver al principio"/);
  assert.match(html,/Notificaciones, 0 sin leer/);assert.match(html,/aria-label="Opciones"/);
  assert.doesNotMatch(html,/<input/);assert.doesNotMatch(html,/>Copias</);assert.doesNotMatch(html,/>＋ Añadir</);
  assert.match(html,/Continuar viendo/);assert.match(html,/Visto el episodio 4/);
});
test('Organizar contains all status filters, rating order, favorites and personal lists',()=>{
  const html=render({organizeOpen:true});
  for(const label of ['Todos','Pendiente','Viendo','Completado','Abandonado','Nota: mayor a menor','Solo favoritos','Para repetir'])assert.ok(html.includes(label),label);
  assert.match(html,/role="dialog"/);
});
test('premieres screen renders monthly calendar navigation',()=>{
  const Calendar=require('../src/Calendar').default;const html=renderToStaticMarkup(React.createElement(Calendar,{library,topInset:0,onOpen(){}}));assert.match(html,/Calendario de estrenos/);assert.match(html,/Mes anterior/);assert.match(html,/Mes siguiente/);assert.match(html,/Ver todo el mes/);
});
test('editor exposes favorite, personal lists and advance reminder choices',()=>{
  const html=render({draft:library[0],listText:'Para repetir'});
  for(const label of ['Marcar como favorito','Mis listas (separadas por comas)','Hora del aviso','3 día(s) antes','Guardar cambios'])assert.ok(html.includes(label),label);
});
const ServiceSheets=require('../src/ServiceSheets.js').default;
const {BackupControls,ImportPreview}=require('../src/ServiceSheets.js');
const serviceController=(extra={})=>({library,busy:false,pendingImport:null,svc:{prefs:require('../src/preferences.cjs').DEFAULTS,inbox:[],history:[],backups:[],...extra}});
test('new options render interface preferences, official about version and persistent notification inbox',()=>{
 const c=serviceController({inbox:[{id:'one',title:'Nueva temporada',body:'Estreno de ejemplo',at:Date.now(),readAt:null,type:'reminder'}]});
 const show=panel=>renderToStaticMarkup(React.createElement(ServiceSheets,{c,panel,setPanel(){}}));
 for(const label of ['Oscuro','Claro','Sistema','Muy grande','Compactas','Amplias'])assert.ok(show('interface').includes(label),label);
 assert.match(show('about'),/AnimeList 1.5.1/);assert.match(show('about'),/Android 10/);
 assert.match(show('notifications'),/1 sin leer/);assert.match(show('notifications'),/Nueva temporada/);
 assert.match(show('notificationSettings'),/Borrado automático/);assert.match(show('notificationSettings'),/No borrar/);assert.match(show('notificationSettings'),/no necesitas cuenta ni credencial/);assert.doesNotMatch(show('notificationSettings'),/Guardar conexión|Credencial de lectura/);assert.match(show('history'),/Deshacer acciones/);
});
test('notification badge appears at lower left and reflects only unread entries',()=>{
 const html=render({svc:{prefs:require('../src/preferences.cjs').DEFAULTS,inbox:[{id:'a',at:1,readAt:null},{id:'b',at:2,readAt:3}],history:[],backups:[]}});assert.match(html,/Notificaciones, 1 sin leer/);
});
test('backup preview shows counts and requires a separate restore action',()=>{
 const c=serviceController();c.pendingImport={name:'Mi copia.json',counts:{series:4,favorites:2,lists:1,episodes:12},library:[]};
 const html=renderToStaticMarkup(React.createElement(ImportPreview,{c}));assert.match(html,/4 series/);assert.match(html,/12 episodios vistos/);assert.match(html,/Reemplazar biblioteca con esta copia/);assert.match(html,/Cancelar importación/);
 const controls=renderToStaticMarkup(React.createElement(BackupControls,{c}));assert.match(controls,/Última copia creada/);assert.match(controls,/Diaria al abrir la app/);
});
test('Explore lives in bottom navigation and offers AniList categories above its search',()=>{const html=render({tab:'Explorar'});assert.match(html,/Explorar anime en AniList/);for(const label of ['En emisión','Calendario','Animes','Películas','Estrenos','Buscar en AniList','Filtros y orden de AniList'])assert.ok(html.includes(label),label);assert.ok(html.indexOf('En emisión')<html.indexOf('aria-label="Buscar en AniList"'));assert.doesNotMatch(html,/>Descubrir en AniList</);});
test('recent searches expose repeat, individual removal and clear controls',()=>{const Recent=require('../src/RecentSearches').default;const html=renderToStaticMarkup(React.createElement(Recent,{recent:{items:['Naruto'],error:'',remove(){},clear(){}},onSelect(){}}));assert.match(html,/Buscar de nuevo: Naruto/);assert.match(html,/Quitar búsqueda: Naruto/);assert.match(html,/Borrar búsquedas recientes/);});
test('home has independent native rows with inertia, snap, virtualization and a local Profile entry',()=>{const html=render();assert.match(html,/aria-label="Perfil"/);assert.match(html,/Filas por listas y categorías/);assert.doesNotMatch(html,/Horizontal en bucle|Serie siguiente en bucle|Ficha siguiente/);const outer=observedLists.find(x=>x.testID==='streaming-library'),rows=observedLists.filter(x=>x.testID?.startsWith('row-'));assert.ok(outer);assert.ok(rows.length>1);assert.ok(!outer.horizontal);for(const row of rows){assert.equal(row.horizontal,true);assert.equal(row.decelerationRate,'normal');assert.equal(row.snapToAlignment,'start');assert.ok(row.snapToInterval>0);assert.equal(row.disableIntervalMomentum,false);assert.equal(row.nestedScrollEnabled,true);assert.equal(row.directionalLockEnabled,true);assert.equal(new Set(row.data.map(x=>x.id)).size,row.data.length);assert.ok(row.initialNumToRender<=6);}assert.notEqual(rows[0].onScroll,rows[1].onScroll);});
test('profile explicitly remains local without pretending accounts or synchronization are active',()=>{const Profile=require('../src/Profile').default;const html=renderToStaticMarkup(React.createElement(Profile,{visible:true,library,onClose(){},onBackups(){}}));assert.match(html,/Tu perfil local/);assert.match(html,/Cuenta y sincronización/);assert.match(html,/Crear cuenta/);assert.match(html,/Iniciar sesión/);assert.match(html,/Abrir copias de seguridad/);assert.doesNotMatch(html,/Sincronizado correctamente/);});
test('local library search sort panel exposes the five requested orders and explains missing legacy data',()=>{const Sort=require('../src/LibrarySort').default;const html=renderToStaticMarkup(React.createElement(Sort,{visible:true,value:'alpha',onSelect(){},onClose(){}}));for(const label of ['Más recientes','Más antiguos','Nombre (A–Z)','Más capítulos','Menos capítulos'])assert.ok(html.includes(label),label);assert.match(html,/todas las temporadas/);});
test('scrolling one category updates only that row position and leaves other rows unchanged',()=>{const Row=require('../src/StreamRow').default,positions={current:new Map([['q:favorites',75]])};observedLists.length=0;renderToStaticMarkup(React.createElement(Row,{row:{id:'status:Pendiente',title:'Para ver',items:library},positionPrefix:'q',positions,onOpen(){},onFavorite(){},onResume(){},busy:false}));const list=observedLists[0];list.onScroll({nativeEvent:{contentOffset:{x:120}}});assert.equal(positions.current.get('q:status:Pendiente'),120);assert.equal(positions.current.get('q:favorites'),75);});
test('web rows configure CSS snap independently from native page-based carousels',()=>{const Row=require('../src/StreamRow').default;native.Platform.OS='web';try{observedLists.length=0;renderToStaticMarkup(React.createElement(Row,{row:{id:'test',title:'Prueba',items:library},positionPrefix:'q',positions:{current:new Map()},onOpen(){},onFavorite(){},onResume(){},busy:false}));const list=observedLists[0];assert.equal(list.style.scrollSnapType,'x mandatory');assert.equal(list.style.scrollPaddingLeft,18);assert.equal(list.pagingEnabled,undefined);}finally{native.Platform.OS='android';}});
test('connected profile exposes real sync controls and conflict decisions without registration fields',()=>{const Profile=require('../src/Profile').default;const cloud={phase:'ready',user:{id:'u',email:'a@example.com'},name:'Mi perfil',busy:false,status:'Cambios pendientes',lastSync:'2026-01-01T10:00:00Z',conflict:{entries:[{title:'Mi Anime',field:'Episodios vistos'}]},sync(){},saveName(){},signOut(){},resolve(){},cancelConflict(){}};const html=renderToStaticMarkup(React.createElement(Profile,{visible:true,library,cloud,onClose(){},onBackups(){}}));for(const label of ['Mi perfil','Sincronizar ahora','Priorizar cambios de este dispositivo','Priorizar cambios de la nube','Cerrar sesión en este dispositivo'])assert.ok(html.includes(label),label);assert.doesNotMatch(html,/Crear cuenta/);});
