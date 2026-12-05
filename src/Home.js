import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Animated, FlatList, Image, Modal, Pressable, ScrollView, Switch, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar as ExpoStatusBar } from 'expo-status-bar';
import { STATUSES } from './library.cjs';
import { ALL_GENRES, availableGenres, availableLists, filterLibrary } from './organization.cjs';
import { headerMotion } from './collection.cjs';
import { requestReminders } from './notifications';
import { offlineSupported } from './offline';
import { Button, Card, Choice, Field, Icon, IconButton, Poster, Sheet, C, s, useAppearance } from './ui';
import Explore from './Explore';
import StreamRow from './StreamRow';
import Profile from './Profile';
import LibrarySort from './LibrarySort';
import {streamRows} from './streaming.cjs';
import useRecents from './useRecents';
import RecentSearches from './RecentSearches';
import {LIBRARY_KEY} from './recents.cjs';

import ServiceSheets,{BackupControls} from './ServiceSheets';
import {DateField,TimeField} from './DateFields';
export default function Home({
  c
}) {
  const {C,s}=useAppearance();
  const {
    library,
    busy,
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
  } = c;
  const localRecent=useRecents(c.scope&&c.scope!=='guest'?`${LIBRARY_KEY}:scope:${c.scope}`:LIBRARY_KEY);
  const [exploreVisited,setExploreVisited]=useState(false);
  useEffect(()=>{if(tab==='Explorar')setExploreVisited(true);},[tab]);
  const [panel,setPanel]=useState(null);
  const unread=c.svc.inbox.filter(x=>!x.readAt).length;
  const [menuOpen, setMenuOpen] = useState(false);
  const [copiesOpen, setCopiesOpen] = useState(false);
  const [localSearchOpen, setLocalSearchOpen] = useState(false);
  const [profileOpen,setProfileOpen]=useState(false);
  useEffect(()=>{if(c.cloud?.choice||c.cloud?.conflict||c.cloud?.recovery)setProfileOpen(true);},[c.cloud?.choice,c.cloud?.conflict,c.cloud?.recovery]);
  const [localSortOpen,setLocalSortOpen]=useState(false);
  const [localSort,setLocalSort]=useState('alpha');
  const positions=useRef(new Map()),positionKey=useRef('');
  const latestActions=useRef(c);latestActions.current=c;
  const favoriteAction=useCallback(id=>latestActions.current.toggleFavorite(id),[]);
  const resumeAction=useCallback(id=>latestActions.current.resume(id),[]);
  const metadataAction=useCallback((media,target)=>latestActions.current.useMetadata(media,target),[]);
  const [libraryQuery, setLibraryQuery] = useState('');
  const [headerHeight, setHeaderHeight] = useState(148);
  const headerY = useRef(new Animated.Value(0)).current;
  const motion = useRef({
    offset: 0,
    travel: 0,
    visible: true
  });
  const listRef = useRef(null);
  const insets = useSafeAreaInsets();
  function showHeader() {
    motion.current = {
      offset: 0,
      travel: 0,
      visible: true
    };
    Animated.timing(headerY, {
      toValue: 0,
      duration: 160,
      useNativeDriver: true
    }).start();
  }
  useEffect(showHeader, [tab]);
  const onScroll=useCallback(event=>{
    const next = headerMotion(motion.current, event.nativeEvent.contentOffset.y);
    if (next.visible !== motion.current.visible) Animated.timing(headerY, {
      toValue: next.visible ? 0 : -headerHeight,
      duration: 180,
      useNativeDriver: true
    }).start();
    motion.current = next;
  },[headerHeight,headerY]);
  function navigate(next) {

    setTab(next);
    showHeader();
    if (next !== 'Explorar') setLinkTarget(null);
  }
  function home() {
    setLocalSearchOpen(false);
    setOrganizeOpen(false);
    navigate('Biblioteca');
    requestAnimationFrame(()=>{const handle=listRef.current;if(handle?.scrollToOffset)handle.scrollToOffset({offset:0,animated:true});else handle?.scrollTo({y:0,animated:true});});
  }
  const filtered=useMemo(()=>filterLibrary(library,{status:filter,genre:genreFilter,sort,favoriteOnly,list:listFilter}),[library,filter,genreFilter,sort,favoriteOnly,listFilter]);
  const localResults=useMemo(()=>filterLibrary(library,{query:libraryQuery,sort:localSort}),[library,libraryQuery,localSort]);
  const rows=useMemo(()=>streamRows(filtered),[filtered]);
  const genres=useMemo(()=>availableGenres(library),[library]),lists=useMemo(()=>availableLists(library),[library]);
  const criteria=JSON.stringify([filter,genreFilter,sort,favoriteOnly,listFilter]);
  if(positionKey.current!==criteria){positions.current.clear();positionKey.current=criteria;}
  const renderRow=useCallback(({item})=><StreamRow row={item} positionPrefix={criteria} positions={positions} onOpen={setSelected} onFavorite={favoriteAction} onResume={resumeAction} busy={busy}/>,[setSelected,favoriteAction,resumeAction,busy,criteria]);
  const exploreController=useMemo(()=>({library,busy,query,setQuery,linkTarget,setLinkTarget,setSelected,useMetadata:metadataAction,scope:c.scope}),[library,busy,query,setQuery,linkTarget,setLinkTarget,setSelected,metadataAction,c.scope]);
  const topInset = headerHeight + 12;
  const summary = [filter !== 'Todos' && filter, genreFilter !== ALL_GENRES && genreFilter, favoriteOnly && 'Favoritos', listFilter].filter(Boolean).join(' · ');
  const patchPremiere = changes => setDraft(value => ({
    ...value,
    nextSeason: {
      ...value.nextSeason,
      ...changes
    }
  }));
  const patchSeason = (id, changes) => setDraft(value => ({
    ...value,
    seasons: value.seasons.map(t => t.id === id ? {
      ...t,
      ...changes
    } : t)
  }));
  const cacheControls = <View style={s.panel}><Text style={s.section}>Portadas sin conexión</Text><Text style={s.muted}>Se guardan al cargarse. Puedes descargar juntas todas las portadas que ya tengas vinculadas.</Text>{coverProgress ? <><Text style={s.accent}>{coverProgress.done} / {coverProgress.total}</Text><Button secondary label="Detener descarga" onPress={() => {
        cancelCovers.current = true;
      }} /></> : <Button secondary label="Descargar mis portadas" disabled={!offlineSupported} onPress={downloadCovers} />}{!!coverMessage && <Text style={s.notice}>{coverMessage}</Text>}{!offlineSupported && <Text style={s.muted}>Disponible en la app Android.</Text>}</View>;
  return <SafeAreaView style={s.safe}><ExpoStatusBar style={C.mode === 'light' ? 'dark' : 'light'} /><View style={{
      flex: 1
    }}>
    {tab==='Biblioteca'&&<FlatList testID="streaming-library" key={criteria} ref={listRef} data={rows} keyExtractor={row=>row.id} renderItem={renderRow} onScroll={onScroll} scrollEventThrottle={32} directionalLockEnabled nestedScrollEnabled initialNumToRender={3} maxToRenderPerBatch={3} windowSize={5} contentContainerStyle={{paddingTop:topInset,paddingBottom:24}} ListHeaderComponent={<View style={{paddingHorizontal:18,gap:8,marginBottom:20}}><Text style={s.section}>Mi biblioteca</Text><Text style={s.muted}>{filtered.length} series · Filas por listas y categorías</Text>{!!summary&&<Text style={s.accent}>{summary}</Text>}</View>} ListEmptyComponent={<View style={s.content}><Text style={s.empty}>No hay series con estos filtros.</Text><Button secondary label="Revisar Organizar" onPress={()=>setOrganizeOpen(true)}/></View>}/>}

    {(tab==='Explorar'||exploreVisited)&&<View style={{flex:1,display:tab==='Explorar'?'flex':'none'}}><Explore c={exploreController} onScroll={onScroll} topInset={topInset}/></View>}

    <Animated.View testID="collapsing-header" style={{
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        zIndex: 5,
        backgroundColor: C.bg,
        transform: [{
          translateY: headerY
        }]
      }} onLayout={event => setHeaderHeight(event.nativeEvent.layout.height)}><View style={s.header}><Image source={require('../assets/icon.png')} accessibilityLabel="Logo de AnimeList" style={s.logo} /><View style={{
            flex: 1
          }}><Text adjustsFontSizeToFit numberOfLines={1} style={s.brand}>ANIME<Text style={{
                color: C.purple
              }}>LIST</Text></Text><Text style={s.muted}>{library.length} historias en tu colección</Text></View>{busy && <ActivityIndicator color={C.purple} size="small" />}<IconButton name="ellipsis-vertical" label="Opciones" disabled={busy} onPress={() => setMenuOpen(true)} /></View><View style={s.tabs}>{['Biblioteca', 'Organizar'].map(name => <TouchableOpacity key={name} accessibilityRole="button" accessibilityState={{
            selected: name === tab
          }} onPress={() => name === 'Organizar' ? setOrganizeOpen(true) : navigate(name)} style={[s.tab, tab === name && s.tabActive]}><Text style={{
              color: tab === name ? C.text : C.muted,
              fontSize: 12
            }}>{name}</Text></TouchableOpacity>)}</View>{!!notice && <TouchableOpacity onPress={() => setNotice('')} style={{
          padding: 14,
          paddingTop: 0
        }}><Text style={s.notice}>{notice} · Cerrar</Text></TouchableOpacity>}</Animated.View>
  </View>
  <View style={s.bottomBar}><TouchableOpacity accessibilityRole="button" accessibilityLabel={`Notificaciones, ${unread} sin leer`} onPress={()=>setPanel('notifications')} style={s.bottomItem}><View style={{width:28,height:28}}><Icon name="notifications-outline"/>{unread>0&&<View style={{position:'absolute',left:-6,bottom:-3,minWidth:17,borderRadius:9,backgroundColor:'#B62045',paddingHorizontal:3}}><Text style={{color:'#fff',fontSize:11,textAlign:'center'}}>{unread>99?'99+':unread}</Text></View>}</View><Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} style={s.bottomLabel}>Notificaciones</Text></TouchableOpacity><TouchableOpacity accessibilityRole="button" accessibilityLabel="Explorar anime en AniList" onPress={()=>navigate('Explorar')} style={s.bottomItem}><Icon name="compass-outline" color={tab==='Explorar'?C.purple:C.muted}/><Text style={s.bottomLabel}>Explorar</Text></TouchableOpacity><TouchableOpacity accessibilityRole="button" accessibilityLabel="Inicio, volver al principio" onPress={home} style={s.bottomItem}><Icon name="home-outline" color={tab === 'Biblioteca' ? C.purple : C.muted} /><Text style={[s.bottomLabel, tab === 'Biblioteca' && {
          color: C.purple
        }]}>Inicio</Text></TouchableOpacity><TouchableOpacity accessibilityRole="button" accessibilityLabel="Buscar en mi biblioteca" onPress={() => setLocalSearchOpen(true)} style={s.bottomItem}><Icon name="search-outline" /><Text style={s.bottomLabel}>Buscar</Text></TouchableOpacity><TouchableOpacity accessibilityRole="button" accessibilityLabel="Perfil" onPress={()=>setProfileOpen(true)} style={s.bottomItem}><Icon name="person-circle-outline"/><Text style={s.bottomLabel}>Perfil</Text></TouchableOpacity></View>

  <Modal visible={menuOpen} animationType="fade" transparent onRequestClose={() => setMenuOpen(false)}><Pressable accessibilityLabel="Cerrar menú de opciones" style={s.menuBackdrop} onPress={() => setMenuOpen(false)}><View style={[s.menu, {
          top: insets.top + 58
        }]} onStartShouldSetResponder={() => true}><TouchableOpacity accessibilityRole="button" onPress={() => {
            setMenuOpen(false);
            edit();
          }} style={s.menuItem}><Icon name="add-outline" color={C.purple} /><Text style={s.body}>Añadir</Text></TouchableOpacity><TouchableOpacity accessibilityRole="button" onPress={() => {
            setMenuOpen(false);
            setCopiesOpen(true);
          }} style={s.menuItem}><Icon name="save-outline" color={C.purple} /><Text style={s.body}>Copias</Text></TouchableOpacity>{[['history','Deshacer acciones','arrow-undo-outline'],['interface','Interfaz','color-palette-outline'],['about','Acerca de','information-circle-outline']].map(([value,label,icon])=><TouchableOpacity key={value} accessibilityRole="button" style={s.menuItem} onPress={()=>{setMenuOpen(false);setPanel(value);}}><Icon name={icon} color={C.purple}/><Text style={s.body}>{label}</Text></TouchableOpacity>)}</View></Pressable></Modal>

  <Sheet visible={organizeOpen} title="Organizar" onClose={() => setOrganizeOpen(false)}><Text style={s.section}>Estado</Text><View style={s.wrap}>{['Todos', ...STATUSES].map(status => <Choice key={status} label={status} active={filter === status} onPress={() => setFilter(status)} />)}</View><Text style={s.section}>Orden</Text><View style={s.wrap}><Choice label="Alfabético A–Z" active={sort === 'alpha'} onPress={() => setSort('alpha')} /><Choice label="Nota: mayor a menor" active={sort === 'score'} onPress={() => setSort('score')} /></View><Text style={s.muted}>Las series sin nota aparecen al final. Los empates se ordenan por título.</Text><Text style={s.section}>Género</Text><View style={s.wrap}>{[ALL_GENRES, ...genres].map(genre => <Choice key={genre} label={genre} active={genreFilter === genre} onPress={() => setGenreFilter(genre)} />)}</View><Text style={s.section}>Favoritos</Text><View style={s.wrap}><Choice label="Toda la colección" active={!favoriteOnly} onPress={() => setFavoriteOnly(false)} /><Choice label="★ Solo favoritos" active={favoriteOnly} onPress={() => setFavoriteOnly(true)} /></View><Text style={s.section}>Mis listas</Text><View style={s.wrap}><Choice label="Todas las listas" active={!listFilter} onPress={() => setListFilter(null)} />{lists.map(name => <Choice key={name} label={name} active={listFilter === name} onPress={() => setListFilter(name)} />)}</View><Text style={s.muted}>Crea y asigna listas al editar una ficha. Puedes poner una serie en varias listas.</Text>{!!listFilter && <Button secondary disabled={busy} label={`Eliminar lista «${listFilter}»`} onPress={() => removeList(listFilter)} />}<Button label={`Ver ${filtered.length} resultado(s)`} onPress={() => {
        setOrganizeOpen(false);
        home();
      }} /><Button secondary label="Restablecer filtros y orden" onPress={() => {
        setFilter('Todos');
        setGenreFilter(ALL_GENRES);
        setSort('alpha');
        setFavoriteOnly(false);
        setListFilter(null);
      }} />{cacheControls}</Sheet>

  <Sheet visible={localSearchOpen} title="Buscar en mi biblioteca" onClose={() => setLocalSearchOpen(false)} scroll={false}><View style={{
        flex: 1
      }}><View style={{
          padding: 18,
          gap: 8
        }}><View style={[s.row,{alignItems:'flex-end'}]}><View style={{flex:1}}><Field label="Título guardado" autoFocus value={libraryQuery} onChangeText={setLibraryQuery} onSubmitEditing={()=>localRecent.add(libraryQuery)} placeholder="Escribe el nombre de una serie…" /></View><IconButton name="filter-outline" label="Ordenar búsqueda en mi biblioteca" onPress={()=>setLocalSortOpen(true)}/></View><Text style={s.muted}>{localResults.length} resultado(s) en toda tu biblioteca</Text>{!libraryQuery&&<RecentSearches recent={localRecent} onSelect={term=>{setLibraryQuery(term);localRecent.add(term);}}/>}</View><FlatList keyboardShouldPersistTaps="handled" data={localResults} keyExtractor={x => x.id} contentContainerStyle={{
          paddingHorizontal: 18,
          paddingBottom: 20
        }} renderItem={({
          item
        }) => <Card item={item} onPress={() => {
          localRecent.add(libraryQuery);
          setLocalSearchOpen(false);
          setSelected(item.id);
        }} onFavorite={() => toggleFavorite(item.id)} disabled={busy} />} ListEmptyComponent={<Text style={s.empty}>No hay coincidencias en tu biblioteca.</Text>} /></View></Sheet>

  <Sheet visible={copiesOpen} title="Copias y recuperación" onClose={() => setCopiesOpen(false)}><BackupControls c={c}/><Text style={s.body}>Exporta una copia y guárdala fuera de la app para conservar la colección si cambias de teléfono.</Text><Button label="Exportar biblioteca (JSON)" onPress={exportBackup} disabled={busy} /><Button secondary label="Importar copia" onPress={importBackup} disabled={busy} /><Button secondary label="Recuperar copia local anterior" onPress={recover} disabled={busy} /><Text style={s.muted}>Incluye temporadas, notas, favoritos, listas y avisos. Las imágenes descargadas permanecen en este teléfono; puedes volver a descargarlas al restaurar.</Text><Button secondary label="Reintentar avisos" onPress={async () => {
        if (await requestReminders()) await syncReminders(libraryRef.current);else Alert.alert('Permiso pendiente', 'Activa las notificaciones de AnimeList en los ajustes de Android.');
      }} />{cacheControls}<Text style={s.muted}>Android puede retrasar avisos por ahorro de batería. Abre la app si cambias la zona horaria. No hay cuenta ni copia automática en la nube.</Text></Sheet>

  <Sheet visible={!!selectedItem && !draft} title="Ficha de la serie" contentKey={selectedItem?.id} onClose={() => setSelected(null)}>{selectedItem && <View style={{gap:14}}><View style={s.row}><Poster item={selectedItem} large /><View style={{
            flex: 1,
            gap: 9
          }}><Text style={s.heading}>{selectedItem.title}</Text><Text style={s.muted}>{selectedItem.genre}</Text><Text style={s.accent}>{selectedItem.status} · {selectedItem.score == null ? 'Sin nota' : `${selectedItem.score}/10`}</Text><Button secondary disabled={busy} label={selectedItem.favorite ? '★ En favoritos' : '☆ Añadir a favoritos'} onPress={() => toggleFavorite(selectedItem.id)} /></View></View>{!!selectedItem.lists.length && <View style={s.wrap}>{selectedItem.lists.map(name => <Text style={s.accent} key={name}>{name}</Text>)}</View>}<Text style={s.section}>Sinopsis</Text><Text style={s.body}>{selectedItem.synopsis || 'Sin sinopsis. Elige una ficha de AniList o escríbela al editar.'}</Text><Button secondary disabled={busy} label="Elegir portada y sinopsis en AniList" onPress={() => findCover(selectedItem)} /><Text style={s.section}>Temporadas y episodios</Text>{selectedItem.seasons.map(season => <View key={season.id} style={s.panel}><Text style={s.cardTitle}>{season.name}</Text><Text style={s.muted}>{season.episodesWatched} / {season.totalEpisodes ?? '?'} episodios</Text><View style={s.row}><Button secondary label="− Episodio" disabled={busy || season.episodesWatched === 0} onPress={() => episode(selectedItem, season, -1)} /><Button label="＋ Episodio" disabled={busy || season.episodesWatched === season.totalEpisodes} onPress={() => episode(selectedItem, season, 1)} /></View></View>)}{!!selectedItem.nextSeason.date && <><Text style={s.section}>{selectedItem.nextSeason.label || 'Próxima temporada'}</Text><Text style={s.date}>{selectedItem.nextSeason.date} · {selectedItem.nextSeason.enabled ? `Aviso ${selectedItem.nextSeason.time}${selectedItem.nextSeason.advanceDays ? ` y ${selectedItem.nextSeason.advanceDays} día(s) antes` : ''}` : 'Sin aviso'}</Text></>}<Button disabled={busy} label="Editar ficha, listas y avisos" onPress={() => edit(selectedItem)} /><Button secondary disabled={busy||!c.svc.history.length} label="Deshacer última acción" onPress={c.undoLast}/><Button secondary disabled={busy} label="Eliminar serie" onPress={() => remove(selectedItem)} /></View>}</Sheet>

  <Sheet visible={!!draft} title="Editar ficha" onClose={() => !busy && setDraft(null)}>{draft && <><Field label="Título" value={draft.title} onChangeText={title => setDraft({
          ...draft,
          title
        })} /><Field label="Géneros" value={draft.genre} onChangeText={genre => setDraft({
          ...draft,
          genre
        })} /><Field label="Sinopsis" multiline value={draft.synopsis} onChangeText={synopsis => setDraft({
          ...draft,
          synopsis
        })} /><Text style={s.section}>Estado</Text><View style={s.wrap}>{STATUSES.map(status => <Choice key={status} label={status} active={draft.status === status} onPress={() => setDraft({
            ...draft,
            status
          })} />)}</View><Field label="Mi nota (0–10, vacío para quitarla)" keyboardType="decimal-pad" value={draft.score == null ? '' : String(draft.score)} onChangeText={score => setDraft({
          ...draft,
          score: score.replace(',', '.')
        })} /><View style={s.row}><Text style={[s.body, {
            flex: 1
          }]}>Marcar como favorito</Text><Switch accessibilityLabel="Marcar como favorito" value={draft.favorite} onValueChange={favorite => setDraft({
            ...draft,
            favorite
          })} trackColor={{
            true: C.purple
          }} /></View><Field label="Mis listas (separadas por comas)" placeholder="Para repetir, Ver con amigos" value={listText} onChangeText={setListText} /><Text style={s.muted}>Escribe un nombre nuevo para crear una lista, o quítalo de aquí para sacar esta serie de ella.</Text><Text style={s.section}>Temporadas</Text>{draft.seasons.map(season => <View style={s.panel} key={season.id}><Field label="Nombre de temporada" value={season.name} onChangeText={name => patchSeason(season.id, {
            name
          })} />{[['Vistos', 'episodesWatched'], ['Total (vacío si no lo sabes)', 'totalEpisodes']].map(([label, key]) => <Field key={key} label={label} keyboardType="number-pad" value={season[key] == null ? '' : String(season[key])} onChangeText={value => patchSeason(season.id, {
            [key]: value
          })} />)}{draft.seasons.length > 1 && <Button secondary label="Quitar esta temporada" onPress={() => Alert.alert('Quitar temporada', 'Se quitará al guardar los cambios.', [{
            text: 'Cancelar',
            style: 'cancel'
          }, {
            text: 'Quitar',
            onPress: () => setDraft(current => ({
              ...current,
              seasons: current.seasons.filter(t => t.id !== season.id)
            }))
          }])} />}</View>)}<Button secondary label="＋ Añadir temporada" onPress={() => setDraft({
          ...draft,
          seasons: [...draft.seasons, {
            id: `season-${Date.now()}`,
            name: `Temporada ${draft.seasons.length + 1}`,
            episodesWatched: 0,
            totalEpisodes: null
          }]
        })} /><Text style={s.section}>Próxima temporada</Text><Field label="Nombre o nota del estreno" value={draft.nextSeason.label} onChangeText={label => patchPremiere({
          label
        })} /><DateField value={draft.nextSeason.date} onChange={date=>patchPremiere({date,...(!date?{enabled:false}:{})})}/><TimeField label="Hora del aviso" value={draft.nextSeason.time} onChange={time=>patchPremiere({time})}/><Text style={s.label}>Aviso adicional antes del estreno</Text><View style={s.wrap}>{[0, 1, 3, 7, 14].map(days => <Choice key={days} label={days ? `${days} día(s) antes` : 'Solo el día del estreno'} active={draft.nextSeason.advanceDays === days} onPress={() => patchPremiere({
            advanceDays: days
          })} />)}</View><Text style={s.muted}>El aviso anticipado usa la misma hora local que el del estreno. Solo se programan fechas futuras.</Text><View style={s.row}><Text style={[s.body, {
            flex: 1
          }]}>Activar avisos de este estreno</Text><Switch accessibilityLabel="Activar avisos de estreno" value={draft.nextSeason.enabled} onValueChange={enabled => patchPremiere({
            enabled
          })} trackColor={{
            true: C.purple
          }} /></View><Button label={busy ? 'Guardando…' : 'Guardar cambios'} disabled={busy} onPress={saveDraft} /><Button secondary disabled={busy} label="Cancelar" onPress={() => setDraft(null)} /></>}</Sheet>
  <LibrarySort visible={localSortOpen} value={localSort} onClose={()=>setLocalSortOpen(false)} onSelect={value=>{setLocalSort(value);setLocalSortOpen(false);}}/>
  <Profile cloud={c.cloud} visible={profileOpen} library={library} onClose={()=>setProfileOpen(false)} onBackups={()=>{setProfileOpen(false);setCopiesOpen(true);}}/>
  <ServiceSheets c={c} panel={panel} setPanel={setPanel}/>
  </SafeAreaView>;
}
