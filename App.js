import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, AppState, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { initialAnime } from './src/initialAnime';
import { STATUSES, uid, normalizeItem, loadLibrary, createWriter, restoreLibrary, encode, decode, isDate, isTime, reminderTime, RECOVERY_KEY, fromAniList } from './src/library.cjs';
import { requestReminders, reconcileReminders } from './src/notifications';
import { ALL_GENRES } from './src/organization.cjs';
import { advanceEpisode, nextEpisode } from './src/collection.cjs';
import { coverCache, offlineSupported } from './src/offline';
import { Button, C, s } from './src/ui';
import Home from './src/Home';
import useServices from './src/useServices';
import {AppearanceProvider} from './src/ui';
import {ImportPreview} from './src/ServiceSheets';
import {inspectBackup} from './src/backups.cjs';
import {undo} from './src/history.cjs';
import useCloud,{accountVault} from './src/useCloud';
const confirm = (title, body) => new Promise(resolve => Alert.alert(title, body, [{
  text: 'Cancelar',
  style: 'cancel',
  onPress: () => resolve(false)
}, {
  text: 'Continuar',
  onPress: () => resolve(true)
}], {
  cancelable: true,
  onDismiss: () => resolve(false)
}));
function Main() {
  const [library, setLibrary] = useState([]);
  const libraryRef = useRef([]);
  const loadedRef = useRef(false);
  const writer = useRef(createWriter(AsyncStorage));
  const locked = useRef(false);
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [tab, setTab] = useState('Biblioteca');
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('Todos');
  const [genreFilter, setGenreFilter] = useState(ALL_GENRES);
  const [organizeOpen, setOrganizeOpen] = useState(false);
  const [sort, setSort] = useState('alpha');
  const [favoriteOnly, setFavoriteOnly] = useState(false);
  const [listFilter, setListFilter] = useState(null);
  const [listText, setListText] = useState('');
  const [coverProgress, setCoverProgress] = useState(null);
  const [coverMessage, setCoverMessage] = useState('');
  const cancelCovers = useRef(false);



  const [selected, setSelected] = useState(null);
  const [draft, setDraft] = useState(null);

  const selectedItem = library.find(x => x.id === selected);
  const svc=useServices(libraryRef,setNotice,id=>setSelected(id));
  const cloud=useCloud(loaded,libraryRef,{applyAccount,recoverActive,applyCloud:items=>persist(items,true,{fromCloud:true})});
  async function recoverActive(){const owner=await accountVault.owner();if(svc.scopeRef.current!==owner)await svc.changeScope();const raw=await AsyncStorage.getItem('@animelist/library_v2');if(raw)showLibrary(decode(raw));}
  async function applyAccount(owner,items){if(locked.current)throw Error('Network: guardado en curso.');locked.current=true;setBusy(true);try{await accountVault.swap(owner,libraryRef.current,items);await svc.changeScope();showLibrary(items);setSelected(null);setDraft(null);setQuery('');setLinkTarget(null);setNotice('');setPendingImport(null);resetOrganization();await syncReminders(items);}finally{locked.current=false;setBusy(false);}}
  const [pendingImport,setPendingImport]=useState(null);
  async function undoLast(){const entry=svc.historyRef.current[0];if(!entry)return;try{const next=undo(libraryRef.current,entry);if(await persist(next,false,{undo:true}))await svc.popHistory(entry.id);}catch(e){Alert.alert('No se pudo deshacer',e.message);}}
  async function previewStoredBackup(item){try{setPendingImport({...inspectBackup(await FileSystem.readAsStringAsync(item.uri)),name:item.name});}catch(e){Alert.alert('Copia no disponible',e.message);}}
  async function applyImport(){if(!pendingImport)return;if(pendingImport.library.some(x=>x.nextSeason.enabled))await requestReminders();if(await persist(pendingImport.library,true)){setPendingImport(null);resetOrganization();}}
  function showLibrary(next) {
    loadedRef.current = true;
    libraryRef.current = next;
    setLibrary(next);
  }
  async function syncReminders(next) {
    try {
      await svc.syncNotifications(next);
    } catch {
      setNotice('La biblioteca está guardada, pero no se pudieron actualizar los avisos. Pulsa «Reintentar avisos» en Copias.');
    }
  }
  async function load() {
    setLoadError('');
    setLoaded(false);
    try {
      await accountVault.recover();
      await svc.initialize();
      const result = await loadLibrary(AsyncStorage, initialAnime);
      showLibrary(result.library);
      setLoaded(true);
      if (result.migrated) setNotice('Biblioteca v1 recuperada. Tu progreso anterior está en Temporada 1.');
      await syncReminders(result.library);
      svc.refresh().catch(()=>{});
    } catch (e) {
      setLoadError(`No se pudo abrir la biblioteca. Tus datos no se han sobrescrito. ${e.message}`);
    }
  }
  useEffect(() => {
    load();
    const sub = AppState.addEventListener('change', state => {
      if (state === 'active' && loadedRef.current && !cloud.busyRef.current) {syncReminders(libraryRef.current);svc.refresh().catch(()=>{});}
    });
    return () => {
      sub.remove();
      cancelCovers.current = true;
    };
  }, []);
  async function persist(next, restoring = false, meta = {}) {
    if (locked.current||(!meta.fromCloud&&cloud.busyRef.current)) return false;
    locked.current = true;
    setBusy(true);
    try {
      const known=new Set(libraryRef.current);
      next=next.map((x,i)=>known.has(x)?x:normalizeItem(x,i));
      const before=libraryRef.current;
      if(restoring)await svc.createBackup(encode(before),'before-restore');
      if (restoring) await restoreLibrary(AsyncStorage, next);else await writer.current(next);
      showLibrary(next);
      setLoaded(true);
      setLoadError('');
      await syncReminders(next);
      await svc.afterChange(before,next,{...meta,restoring});
      if(!meta.fromCloud)cloud.changed();
      return true;
    } catch (e) {
      Alert.alert('No se pudo guardar', `La operación no se ha completado. ${e.message}`);
      return false;
    } finally {
      locked.current = false;
      setBusy(false);
    }
  }
  function edit(item) {
    const value = JSON.parse(JSON.stringify(item || normalizeItem({
      id: uid(),
      title: 'Nueva serie', addedAt:Date.now()
    }, 0)));
    if(!item)value.nextSeason.time=svc.prefsRef.current.defaultReminderTime;
    setDraft(value);
    setListText(value.lists.join(', '));
  }
  async function saveDraft() {
    if (!draft.title.trim()) return Alert.alert('Falta el título', 'Escribe el nombre de la serie.');
    if (draft.score !== '' && draft.score != null && (!Number.isFinite(Number(draft.score)) || Number(draft.score) < 0 || Number(draft.score) > 10)) return Alert.alert('Nota no válida', 'Escribe un número entre 0 y 10.');
    for (const season of draft.seasons) {
      if (!/^\d+$/.test(String(season.episodesWatched)) || season.totalEpisodes != null && season.totalEpisodes !== '' && (!/^\d+$/.test(String(season.totalEpisodes)) || Number(season.totalEpisodes) < 1)) return Alert.alert('Episodios no válidos', 'Usa números enteros: vistos desde 0 y total desde 1, o deja el total vacío.');
      if (season.totalEpisodes && Number(season.episodesWatched) > Number(season.totalEpisodes)) return Alert.alert('Revisa el progreso', 'Los episodios vistos no pueden superar el total de esa temporada.');
    }
    if (draft.nextSeason.date && !isDate(draft.nextSeason.date)) return Alert.alert('Fecha no válida', 'Usa AAAA-MM-DD, por ejemplo 2027-04-15.');
    if (!isTime(draft.nextSeason.time)) return Alert.alert('Hora no válida', 'Escribe una hora de 00:00 a 23:59, por ejemplo 18:30.');
    if (draft.nextSeason.enabled) {
      const scheduledTime = reminderTime(draft.nextSeason.date, draft.nextSeason.time);
      if (!Number.isFinite(scheduledTime) || scheduledTime <= Date.now()) return Alert.alert('Revisa la fecha y la hora', 'Elige un momento futuro válido en la hora local del teléfono. Si coincide con un cambio de horario, elige otra hora.');
      if (!(await requestReminders())) return Alert.alert('Avisos desactivados', 'Permite las notificaciones en los ajustes de Android o desactiva el aviso para guardar solo la fecha.');
    }
    const item = normalizeItem({
      ...draft,
      lists: listText.split(',')
    }, 0);
    const old = libraryRef.current;
    const next = old.some(x => x.id === item.id) ? old.map(x => x.id === item.id ? item : x) : [item, ...old];
    if (await persist(next,false,{label:`Guardar ficha: ${item.title}`})) {
      setDraft(null);
      setSelected(item.id);
    }
  }
  async function remove(item) {
    if (await confirm('Eliminar serie', `Se quitará «${item.title}» y se cancelará su aviso.`)) {
      if (await persist(libraryRef.current.filter(x => x.id !== item.id),false,{label:`Eliminar: ${item.title}`})) setSelected(null);
    }
  }
  async function episode(item, season, delta) {
    const watched = Math.max(0, Math.min(season.totalEpisodes ?? Infinity, season.episodesWatched + delta));
    await persist(libraryRef.current.map(x => x.id === item.id ? {
      ...x,
      status: delta > 0 && x.status === 'Pendiente' ? 'Viendo' : x.status,
      lastWatchedAt: delta > 0 ? Date.now() : x.lastWatchedAt,
      activeSeasonId: season.id,
      seasons: x.seasons.map(t => t.id === season.id ? {
        ...t,
        episodesWatched: watched
      } : t)
    } : x),false,{label:`Progreso: ${item.title}`,event:{title:item.title,season:season.name,episode:watched,delta}});
  }
  async function useMetadata(media, target) {
    const info = fromAniList(media);
    if (target) {
      // Linking metadata must never replace title, ratings, seasons or premiere reminders.
      const next = libraryRef.current.map(x => x.id === target ? {
        ...x,
        aniListId: info.aniListId,
        coverImage: info.coverImage,
        synopsis: info.synopsis
      } : x);
      if (await persist(next)) {
        setLinkTarget(null);
        setSelected(target);
        setTab('Biblioteca');

      }
    } else {
      if (libraryRef.current.some(x => x.aniListId === info.aniListId || x.title.toLowerCase() === info.title.toLowerCase())) return Alert.alert('Ya está en tu biblioteca', 'Abre la ficha para actualizar sus datos.');
      if (await persist([info, ...libraryRef.current])) setSelected(info.id);
    }
  }
  const [linkTarget, setLinkTarget] = useState(null);
  function findCover(item) {
    setLinkTarget(item.id);
    setSelected(null);
    setTab('Explorar');
    setQuery(item.title);


  }
  async function exportBackup() {
    try {
      if (!(await Sharing.isAvailableAsync())) throw new Error('Este dispositivo no permite compartir archivos.');
      await svc.createBackup(encode(libraryRef.current));
      const uri = `${FileSystem.cacheDirectory}AnimeList-${Date.now()}.json`;
      await FileSystem.writeAsStringAsync(uri, encode(libraryRef.current));
      await Sharing.shareAsync(uri, {
        mimeType: 'application/json',
        dialogTitle: 'Guardar copia de AnimeList',
        UTI: 'public.json'
      });
    } catch (e) {
      Alert.alert('Error al exportar', e.message);
    }
  }
  async function importBackup() {
    try {
      const pick = await DocumentPicker.getDocumentAsync({
        type: ['application/json', 'text/plain', 'application/octet-stream'],
        copyToCacheDirectory: true
      });
      if (pick.canceled) return;
      const info = await FileSystem.getInfoAsync(pick.assets[0].uri);
      if (info.size > 10 * 1024 * 1024) throw new Error('La copia supera los 10 MB.');
      setPendingImport({...inspectBackup(await FileSystem.readAsStringAsync(pick.assets[0].uri)),name:pick.assets[0].name});
    } catch (e) {
      Alert.alert('Copia no válida', e.message);
    }
  }
  async function recover() {
    try {
      const raw = await AsyncStorage.getItem(RECOVERY_KEY);
      if (!raw) throw new Error('No hay una copia local anterior. Puedes importar una copia exportada.');
      setPendingImport({...inspectBackup(raw),name:'Copia local anterior'});
    } catch (e) {
      Alert.alert('No se pudo recuperar', e.message);
    }
  }
  function resetOrganization() { setFilter('Todos'); setGenreFilter(ALL_GENRES); setSort('alpha'); setFavoriteOnly(false); setListFilter(null); }
  async function toggleFavorite(id) {
    await persist(libraryRef.current.map(x => x.id === id ? {
      ...x,
      favorite: !x.favorite
    } : x));
  }
  async function resume(id) {
    const item=libraryRef.current.find(x=>x.id===id),target=item&&nextEpisode(item);
    if(!target)return;
    await persist(advanceEpisode(libraryRef.current,id),false,{label:'Episodio visto: '+item.title,event:{title:item.title,season:target.season.name,episode:target.episode,delta:1}});
  }
  async function removeList(name) {
    if (await confirm('Eliminar lista', 'Se quitará la lista «' + name + '» de las fichas. Las series se conservan.')) {
      if (await persist(libraryRef.current.map(x => ({
        ...x,
        lists: x.lists.filter(n => n.toLocaleLowerCase('es') !== name.toLocaleLowerCase('es'))
      })))) setListFilter(null);
    }
  }
  async function downloadCovers() {
    if (!offlineSupported) return;
    const urls = [...new Set(libraryRef.current.map(x => x.coverImage).filter(Boolean))];
    cancelCovers.current = false;
    setCoverMessage('');
    setCoverProgress({
      done: 0,
      total: urls.length
    });
    let done = 0,
      failed = 0;
    for (const url of urls) {
      if (cancelCovers.current) break;
      try {
        await coverCache.cache(url);
      } catch {
        failed++;
      }
      done++;
      setCoverProgress({
        done,
        total: urls.length
      });
    }
    setCoverProgress(null);
    setCoverMessage(done - failed + ' portada(s) disponible(s) sin conexión.' + (failed ? ' ' + failed + ' no se pudieron guardar; puedes reintentar.' : '') + (cancelCovers.current ? ' Descarga detenida.' : '') + (!urls.length ? ' Vincula primero las fichas con AniList.' : ''));
  }
  if (!loaded) return <AppearanceProvider prefs={svc.prefs}><SafeAreaView style={s.safe}><View style={s.content}><Text style={s.brand}>ANIMELIST</Text>{loadError ? <><Text style={s.error}>{loadError}</Text><Button label="Reintentar" onPress={load} /><Button label="Importar copia" onPress={importBackup} /><Button label="Recuperar copia local" onPress={recover} /></> : <ActivityIndicator color={C.purple} />}</View><ImportPreview c={{pendingImport,setPendingImport,library,busy,applyImport}}/></SafeAreaView></AppearanceProvider>;
  if(loaded&&['boot','switching','locked'].includes(cloud.phase))return <SafeAreaView style={s.safe}><View style={s.content}><Text style={s.heading}>Abriendo tu biblioteca</Text>{cloud.phase==='locked'?<><Text style={s.error}>{cloud.error||'No se pudo abrir la sesión de forma segura.'}</Text><Button label="Reintentar sesión" onPress={()=>cloud.retry().catch(()=>{})}/><Button secondary label="Volver al modo local" onPress={async()=>{if(await confirm('Volver al modo local','Se cerrará la sesión guardada en este dispositivo. Las bibliotecas locales se conservan separadas por cuenta.'))cloud.goLocal().catch(()=>{});}}/></>:<ActivityIndicator color={C.purple}/>}</View></SafeAreaView>;
  return <AppearanceProvider prefs={svc.prefs}><Home key={svc.scope} c={{
    cloud,scope:svc.scope,
    svc,pendingImport,setPendingImport,applyImport,previewStoredBackup,undoLast,
    library,
    busy:busy||cloud.busy,
    notice,
    setNotice,
    tab,
    setTab,
    filter,
    setFilter,
    genreFilter,
    setGenreFilter,
    sort,
    setSort,
    favoriteOnly,
    setFavoriteOnly,
    listFilter,
    setListFilter,
    organizeOpen,
    setOrganizeOpen,
    query,
    setQuery,



    selected,
    setSelected,
    selectedItem,
    draft,
    setDraft,
    listText,
    setListText,
    linkTarget,
    setLinkTarget,
    coverProgress,
    coverMessage,
    cancelCovers,
    downloadCovers,



    edit,
    saveDraft,
    toggleFavorite,
    resume,
    removeList,
    remove,
    episode,

    useMetadata,
    findCover,
    exportBackup,
    importBackup,
    recover,
    syncReminders,
    libraryRef
  }} /></AppearanceProvider>;
}
export default function App() {
  return <SafeAreaProvider><Main /></SafeAreaProvider>;
}
