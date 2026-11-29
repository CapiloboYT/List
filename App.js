import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, AppState, FlatList, Image, KeyboardAvoidingView, Modal, Platform, ScrollView, StatusBar, StyleSheet, Switch, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { StatusBar as ExpoStatusBar } from 'expo-status-bar';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { initialAnime } from './src/initialAnime';
import { STATUSES, uid, normalizeItem, loadLibrary, createWriter, restoreLibrary, encode, decode, progress, isDate, isTime, reminderTime, RECOVERY_KEY, fromAniList } from './src/library.cjs';
import { requestReminders, reconcileReminders } from './src/notifications';
import { searchAnime } from './src/api';
import { ALL_GENRES, availableGenres, filterLibrary } from './src/organization.cjs';

const C = { bg: '#090910', panel: '#171724', line: '#303046', text: '#F4F2FF', muted: '#B4B0C9', purple: '#B19AFF', green: '#72DFB4', red: '#FF9A9A' };
const confirm = (title, body) => new Promise(resolve => Alert.alert(title, body, [{ text: 'Cancelar', style: 'cancel', onPress: () => resolve(false) }, { text: 'Continuar', onPress: () => resolve(true) }], { cancelable: true, onDismiss: () => resolve(false) }));
function Button({ label, onPress, secondary, disabled, expanded }) { return <TouchableOpacity accessibilityRole="button" accessibilityState={{ disabled: !!disabled, ...(expanded == null ? {} : { expanded }) }} disabled={disabled} onPress={onPress} style={[s.button, secondary && s.secondary, disabled && { opacity: 0.45 }]}><Text style={[s.buttonText, secondary && { color: C.purple }]}>{label}</Text></TouchableOpacity>; }
function Field({ label, ...props }) { return <View style={{ marginBottom: 12 }}><Text style={s.label}>{label}</Text><TextInput placeholderTextColor={C.muted} style={[s.input, props.multiline && { minHeight: 95, textAlignVertical: 'top' }]} {...props} /></View>; }
function Poster({ item, large = false }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [item.coverImage]);
  return item.coverImage && !failed ? <Image accessibilityLabel={`Portada de ${item.title}`} source={{ uri: item.coverImage }} onError={() => setFailed(true)} style={[s.poster, large && s.largePoster]} /> : <View style={[s.poster, s.placeholder, large && s.largePoster]}><Text style={s.placeholderText}>{item.title.slice(0, 1)}</Text></View>;
}
function Card({ item, onPress }) { return <TouchableOpacity accessibilityRole="button" onPress={onPress} style={s.card}><Poster item={item} /><View style={{ flex: 1, gap: 5 }}><Text style={s.cardTitle}>{item.title}</Text><Text style={s.muted}>{item.genre}</Text><Text style={s.accent}>{item.status} · {item.score == null ? 'Sin nota' : `${item.score}/10`}</Text><Text style={s.muted}>{item.seasons.length} temporada(s) · {progress(item)} episodios vistos</Text>{!!item.nextSeason.date && <Text style={s.date}>Próximo estreno: {item.nextSeason.date}{item.nextSeason.enabled ? ` · Aviso ${item.nextSeason.time}` : ''}</Text>}</View><Text style={s.accent}>›</Text></TouchableOpacity>; }

function Main() {
  const [library, setLibrary] = useState([]);
  const libraryRef = useRef([]);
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
  const [results, setResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState('');
  const [selected, setSelected] = useState(null);
  const [draft, setDraft] = useState(null);
  const searchId = useRef(0);
  const selectedItem = library.find(x => x.id === selected);

  function showLibrary(next) { libraryRef.current = next; setLibrary(next); }
  async function syncReminders(next) {
    try { await reconcileReminders(next); }
    catch { setNotice('La biblioteca está guardada, pero no se pudieron actualizar los avisos. Pulsa «Reintentar avisos» en Copias.'); }
  }
  async function load() {
    setLoadError(''); setLoaded(false);
    try {
      const result = await loadLibrary(AsyncStorage, initialAnime);
      showLibrary(result.library); setLoaded(true);
      if (result.migrated) setNotice('Biblioteca v1 recuperada. Tu progreso anterior está en Temporada 1.');
      await syncReminders(result.library);
    } catch (e) { setLoadError(`No se pudo abrir la biblioteca. Tus datos no se han sobrescrito. ${e.message}`); }
  }
  useEffect(() => { load(); const sub = AppState.addEventListener('change', state => { if (state === 'active' && libraryRef.current.length) syncReminders(libraryRef.current); }); return () => sub.remove(); }, []);

  async function persist(next, restoring = false) {
    if (locked.current) return false;
    locked.current = true; setBusy(true);
    try {
      if (restoring) await restoreLibrary(AsyncStorage, next); else await writer.current(next);
      showLibrary(next); setLoaded(true); setLoadError('');
      await syncReminders(next);
      return true;
    } catch (e) { Alert.alert('No se pudo guardar', `La operación no se ha completado. ${e.message}`); return false; }
    finally { locked.current = false; setBusy(false); }
  }
  function edit(item) { setDraft(JSON.parse(JSON.stringify(item || normalizeItem({ id: uid(), title: 'Nueva serie' }, 0)))); }
  async function saveDraft() {
    if (!draft.title.trim()) return Alert.alert('Falta el título', 'Escribe el nombre de la serie.');
    if (draft.score !== '' && draft.score != null && (!Number.isFinite(Number(draft.score)) || Number(draft.score) < 0 || Number(draft.score) > 10)) return Alert.alert('Nota no válida', 'Escribe un número entre 0 y 10.');
    for (const season of draft.seasons) {
      if (!/^\d+$/.test(String(season.episodesWatched)) || (season.totalEpisodes != null && season.totalEpisodes !== '' && (!/^\d+$/.test(String(season.totalEpisodes)) || Number(season.totalEpisodes) < 1))) return Alert.alert('Episodios no válidos', 'Usa números enteros: vistos desde 0 y total desde 1, o deja el total vacío.');
      if (season.totalEpisodes && Number(season.episodesWatched) > Number(season.totalEpisodes)) return Alert.alert('Revisa el progreso', 'Los episodios vistos no pueden superar el total de esa temporada.');
    }
    if (draft.nextSeason.date && !isDate(draft.nextSeason.date)) return Alert.alert('Fecha no válida', 'Usa AAAA-MM-DD, por ejemplo 2027-04-15.');
    if (!isTime(draft.nextSeason.time)) return Alert.alert('Hora no válida', 'Escribe una hora de 00:00 a 23:59, por ejemplo 18:30.');
    if (draft.nextSeason.enabled) {
      const scheduledTime = reminderTime(draft.nextSeason.date, draft.nextSeason.time);
      if (!Number.isFinite(scheduledTime) || scheduledTime <= Date.now()) return Alert.alert('Revisa la fecha y la hora', 'Elige un momento futuro válido en la hora local del teléfono. Si coincide con un cambio de horario, elige otra hora.');
      if (!await requestReminders()) return Alert.alert('Avisos desactivados', 'Permite las notificaciones en los ajustes de Android o desactiva el aviso para guardar solo la fecha.');
    }
    const item = normalizeItem(draft, 0);
    const old = libraryRef.current;
    const next = old.some(x => x.id === item.id) ? old.map(x => x.id === item.id ? item : x) : [item, ...old];
    if (await persist(next)) { setDraft(null); setSelected(item.id); }
  }
  async function remove(item) { if (await confirm('Eliminar serie', `Se quitará «${item.title}» y se cancelará su aviso.`)) { if (await persist(libraryRef.current.filter(x => x.id !== item.id))) setSelected(null); } }
  async function episode(item, season, delta) {
    const watched = Math.max(0, Math.min(season.totalEpisodes ?? Infinity, season.episodesWatched + delta));
    await persist(libraryRef.current.map(x => x.id === item.id ? { ...x, seasons: x.seasons.map(t => t.id === season.id ? { ...t, episodesWatched: watched } : t) } : x));
  }
  async function search() {
    const token = ++searchId.current;
    if (!query.trim()) { setResults([]); return; }
    setSearching(true); setSearchError('');
    try { const media = await searchAnime(query); if (token === searchId.current) setResults(media); }
    catch { if (token === searchId.current) setSearchError('No se pudo consultar AniList. Comprueba la conexión y vuelve a buscar.'); }
    finally { if (token === searchId.current) setSearching(false); }
  }
  async function useMetadata(media, target) {
    const info = fromAniList(media);
    if (target) {
      // Linking metadata must never replace title, ratings, seasons or premiere reminders.
      const next = libraryRef.current.map(x => x.id === target ? { ...x, aniListId: info.aniListId, coverImage: info.coverImage, synopsis: info.synopsis } : x);
      if (await persist(next)) { setSelected(target); setTab('Biblioteca'); setResults([]); }
    } else {
      if (libraryRef.current.some(x => x.aniListId === info.aniListId || x.title.toLowerCase() === info.title.toLowerCase())) return Alert.alert('Ya está en tu biblioteca', 'Abre la ficha para actualizar sus datos.');
      if (await persist([info, ...libraryRef.current])) setSelected(info.id);
    }
  }
  const [linkTarget, setLinkTarget] = useState(null);
  function findCover(item) { setLinkTarget(item.id); setSelected(null); setTab('Buscar'); setQuery(item.title); setResults([]); setSearchError(''); }
  async function exportBackup() {
    try {
      if (!await Sharing.isAvailableAsync()) throw new Error('Este dispositivo no permite compartir archivos.');
      const uri = `${FileSystem.cacheDirectory}AnimeList-${Date.now()}.json`;
      await FileSystem.writeAsStringAsync(uri, encode(libraryRef.current));
      await Sharing.shareAsync(uri, { mimeType: 'application/json', dialogTitle: 'Guardar copia de AnimeList', UTI: 'public.json' });
    } catch (e) { Alert.alert('Error al exportar', e.message); }
  }
  async function importBackup() {
    try {
      const pick = await DocumentPicker.getDocumentAsync({ type: ['application/json', 'text/plain', 'application/octet-stream'], copyToCacheDirectory: true });
      if (pick.canceled) return;
      const info = await FileSystem.getInfoAsync(pick.assets[0].uri);
      if (info.size > 10 * 1024 * 1024) throw new Error('La copia supera los 10 MB.');
      const next = decode(await FileSystem.readAsStringAsync(pick.assets[0].uri));
      if (await confirm('Restaurar copia', `Se reemplazará la biblioteca por ${next.length} series. Se conservará una copia local de los datos anteriores. Los avisos se ajustarán a la copia importada.`)) {
        if (next.some(x => x.nextSeason.enabled)) await requestReminders();
        await persist(next, true);
      }
    } catch (e) { Alert.alert('Copia no válida', e.message); }
  }
  async function recover() {
    try {
      const raw = await AsyncStorage.getItem(RECOVERY_KEY);
      if (!raw) throw new Error('No hay una copia local anterior. Puedes importar una copia exportada.');
      const next = decode(raw);
      if (await confirm('Recuperar copia local', `Se restaurarán ${next.length} series de la última copia local anterior a un guardado.`)) await persist(next, true);
    } catch (e) { Alert.alert('No se pudo recuperar', e.message); }
  }
  const genreOptions = availableGenres(library);
  const filtered = filterLibrary(library, { status: filter, genre: genreFilter, query });
  const upcoming = library.filter(x => x.nextSeason.date).sort((a,b) => a.nextSeason.date.localeCompare(b.nextSeason.date));
  if (!loaded) return <SafeAreaView style={s.safe}><View style={s.content}><Text style={s.brand}>ANIME<Text style={s.accent}>LIST</Text></Text>{loadError ? <><Text style={s.error}>{loadError}</Text><Button label="Reintentar" onPress={load} /><Button label="Importar copia" onPress={importBackup} /><Button label="Recuperar copia local" onPress={recover} /></> : <ActivityIndicator color={C.purple} />}</View></SafeAreaView>;
  return <SafeAreaView style={s.safe}><ExpoStatusBar style="light" />
    <View style={s.header}><View style={[s.row, { flex: 1, minWidth: 0 }]}><Image source={require('./assets/icon.png')} accessibilityLabel="Logo de AnimeList" style={s.logo} /><View style={{ flex: 1 }}><Text adjustsFontSizeToFit numberOfLines={1} style={s.brand}>ANIME<Text style={s.accent}>LIST</Text></Text><Text style={s.muted}>{library.length} historias en tu colección</Text></View></View><Button label="＋ Añadir" disabled={busy} onPress={() => edit()} /></View>
    <View style={s.tabs}>{['Biblioteca', 'Buscar', 'Estrenos', 'Copias'].map(t => <TouchableOpacity accessibilityRole="tab" accessibilityState={{ selected: tab === t }} key={t} style={[s.tab, tab === t && { backgroundColor: '#302644' }]} onPress={() => { ++searchId.current; setSearching(false); setTab(t); setQuery(''); setResults([]); setLinkTarget(null); }}><Text style={{ color: tab === t ? C.text : C.muted, fontSize: 12 }}>{t}</Text></TouchableOpacity>)}</View>
    {!!notice && <TouchableOpacity onPress={() => setNotice('')}><Text style={s.notice}>{notice} · Cerrar</Text></TouchableOpacity>}
    {busy && <ActivityIndicator color={C.purple} />}
    {tab === 'Biblioteca' && <View style={{ flex: 1 }}><View style={s.contentTop}><TextInput accessibilityLabel="Buscar en mi biblioteca" value={query} onChangeText={setQuery} placeholder="Buscar en mi biblioteca…" placeholderTextColor={C.muted} style={s.input} /><ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.filters}><Button label={genreFilter === ALL_GENRES ? 'Organizar ▾' : `Organizar · ${genreFilter} ▾`} secondary={!organizeOpen && genreFilter === ALL_GENRES} expanded={organizeOpen} onPress={() => setOrganizeOpen(!organizeOpen)} />{['Todos', ...STATUSES].map(status => <Button key={status} secondary={filter !== status} label={status} onPress={() => setFilter(status)} />)}</ScrollView>{organizeOpen && <View style={s.organizer}><Text style={s.cardTitle}>Filtrar por género</Text><ScrollView style={{ maxHeight: 200 }} nestedScrollEnabled contentContainerStyle={s.wrap}>{[ALL_GENRES, ...genreOptions].map(genre => <Button key={genre} label={genre} secondary={genreFilter !== genre} onPress={() => { setGenreFilter(genre); setOrganizeOpen(false); }} />)}</ScrollView></View>}<Text style={s.muted}>{filtered.length} resultado(s) · A–Z{genreFilter !== ALL_GENRES ? ` · ${genreFilter}` : ''}</Text></View><FlatList data={filtered} keyExtractor={x => x.id} contentContainerStyle={s.content} renderItem={({ item }) => <Card item={item} onPress={() => setSelected(item.id)} />} ListEmptyComponent={<Text style={s.muted}>No hay series con estos filtros. Puedes añadir una o buscar en AniList.</Text>} /></View>}
    {tab === 'Buscar' && <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={s.content}><Text style={s.heading}>{linkTarget ? 'Elegir portada y sinopsis' : 'Descubrir anime'}</Text><Text style={s.muted}>{linkTarget ? 'Busca y confirma el título correcto para tu ficha.' : 'Portadas y datos de AniList. También puedes añadir una serie manualmente.'}</Text><Field label="Título" value={query} onChangeText={setQuery} onSubmitEditing={search} /><Button label={searching ? 'Buscando…' : 'Buscar en AniList'} onPress={search} disabled={searching} />{!!linkTarget && <Button secondary label="Cancelar vinculación" onPress={() => setLinkTarget(null)} />}{searching && <ActivityIndicator color={C.purple} />}{!!searchError && <Text style={s.error}>{searchError}</Text>}{results.map(media => { const item = fromAniList(media); return <View key={media.id} style={s.result}><View style={s.row}><Poster item={item} /><View style={{ flex: 1 }}><Text style={s.cardTitle}>{item.title}</Text><Text style={s.muted}>{item.genre}</Text><Text style={s.muted} numberOfLines={5}>{item.synopsis || 'Sin sinopsis disponible.'}</Text></View></View><Button disabled={busy} label={linkTarget ? 'Usar en mi ficha' : 'Añadir a biblioteca'} onPress={() => useMetadata(media, linkTarget)} /></View>; })}<Text style={s.muted}>Las sinopsis pueden estar en inglés. AniList trata muchas temporadas como títulos separados. Elige la ficha correcta; agrupa tus temporadas manualmente en la biblioteca.</Text></ScrollView>}
    {tab === 'Estrenos' && <ScrollView contentContainerStyle={s.content}><Text style={s.heading}>Próximas temporadas</Text><Text style={s.muted}>Añade una fecha y elige la hora del aviso en cada ficha. Se usa la hora local del teléfono. Las fechas son manuales y pueden cambiar.</Text>{upcoming.map(item => <Card key={item.id} item={item} onPress={() => setSelected(item.id)} />)}{!upcoming.length && <Text style={s.empty}>Todavía no has guardado fechas de estreno.</Text>}</ScrollView>}
    {tab === 'Copias' && <ScrollView contentContainerStyle={s.content}><Text style={s.heading}>Tu biblioteca, a salvo</Text><Text style={s.muted}>La colección se guarda en este teléfono. Exporta una copia y guárdala en Archivos o en tu nube para conservarla si desinstalas la app o cambias de móvil.</Text><Button label="Exportar biblioteca (JSON)" onPress={exportBackup} disabled={busy} /><Button secondary label="Importar copia" onPress={importBackup} disabled={busy} /><Button secondary label="Recuperar copia local anterior" onPress={recover} disabled={busy} /><Text style={s.muted}>Cada guardado conserva una versión local anterior. Las copias incluyen temporadas, notas, fechas y enlaces de portadas; las imágenes se descargan de AniList al mostrarlas.</Text><Button secondary label="Reintentar avisos" onPress={async () => { if (await requestReminders()) { await syncReminders(libraryRef.current); } else Alert.alert('Permiso pendiente', 'Activa las notificaciones para AnimeList en los ajustes de Android.'); }} /><Text style={s.muted}>Los avisos son locales. Android puede retrasarlos por el ahorro de batería. Si cambias la zona horaria, revisa los avisos abriendo la app. No hay cuenta ni copia automática en la nube.</Text></ScrollView>}
    <Modal visible={!!selectedItem && !draft} animationType="slide" onRequestClose={() => setSelected(null)}><SafeAreaView style={s.safe}><ScrollView contentContainerStyle={s.content}>{selectedItem && <><Button secondary label="← Volver" onPress={() => setSelected(null)} /><View style={s.row}><Poster item={selectedItem} large /><View style={{ flex: 1 }}><Text style={s.heading}>{selectedItem.title}</Text><Text style={s.muted}>{selectedItem.genre}</Text><Text style={s.accent}>{selectedItem.status} · {selectedItem.score == null ? 'Sin puntuación' : `${selectedItem.score}/10`}</Text></View></View><Text style={s.section}>Sinopsis</Text><Text style={s.body}>{selectedItem.synopsis || 'Todavía no hay sinopsis. Elige una ficha de AniList o escríbela al editar.'}</Text><Button secondary disabled={busy} label="Elegir portada y sinopsis en AniList" onPress={() => findCover(selectedItem)} /><Text style={s.section}>Temporadas y episodios</Text>{selectedItem.seasons.map(season => <View key={season.id} style={s.season}><Text style={s.cardTitle}>{season.name}</Text><Text style={s.muted}>{season.episodesWatched} / {season.totalEpisodes ?? '?'} episodios</Text><View style={s.row}><Button secondary label="− Episodio" disabled={busy || season.episodesWatched === 0} onPress={() => episode(selectedItem, season, -1)} /><Button label="＋ Episodio" disabled={busy || season.episodesWatched === season.totalEpisodes} onPress={() => episode(selectedItem, season, 1)} /></View></View>)}{!!selectedItem.nextSeason.date && <><Text style={s.section}>{selectedItem.nextSeason.label || 'Próxima temporada'}</Text><Text style={s.date}>{selectedItem.nextSeason.date} · {selectedItem.nextSeason.enabled ? `Aviso solicitado a las ${selectedItem.nextSeason.time}` : 'Sin aviso'}</Text></>}<Button disabled={busy} label="Editar ficha, nota y temporadas" onPress={() => edit(selectedItem)} /><Button disabled={busy} secondary label="Eliminar serie" onPress={() => remove(selectedItem)} /></>}</ScrollView></SafeAreaView></Modal>
    <Modal visible={!!draft} animationType="slide" onRequestClose={() => !busy && setDraft(null)}><SafeAreaView style={s.safe}><KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}><ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={s.content}>{draft && <><Text style={s.heading}>Editar ficha</Text><Field label="Título" value={draft.title} onChangeText={title => setDraft({ ...draft, title })} /><Field label="Géneros" value={draft.genre} onChangeText={genre => setDraft({ ...draft, genre })} /><Field label="Sinopsis" multiline value={draft.synopsis} onChangeText={synopsis => setDraft({ ...draft, synopsis })} /><Text style={s.label}>Estado de la serie (se cambia manualmente)</Text><View style={s.wrap}>{STATUSES.map(status => <Button key={status} label={status} secondary={draft.status !== status} onPress={() => setDraft({ ...draft, status })} />)}</View><Field label="Mi nota (0–10, vacío para quitarla)" keyboardType="decimal-pad" value={draft.score == null ? '' : String(draft.score)} onChangeText={score => setDraft({ ...draft, score: score.replace(',', '.') })} /><Text style={s.section}>Temporadas</Text>{draft.seasons.map((season, i) => <View key={season.id} style={s.season}><Field label="Nombre de temporada" value={season.name} onChangeText={name => setDraft({ ...draft, seasons: draft.seasons.map((t,j) => j === i ? { ...t, name } : t) })} />{[['Vistos', 'episodesWatched'], ['Total (vacío si no lo sabes)', 'totalEpisodes']].map(([label, key]) => <Field key={key} label={label} keyboardType="number-pad" value={season[key] == null ? '' : String(season[key])} onChangeText={value => setDraft({ ...draft, seasons: draft.seasons.map((t,j) => j === i ? { ...t, [key]: value } : t) })} />)}{draft.seasons.length > 1 && <Button secondary label="Quitar esta temporada" onPress={async () => { if (await confirm('Quitar temporada', 'Se quitará de esta ficha al guardar los cambios.')) setDraft(current => ({ ...current, seasons: current.seasons.filter(t => t.id !== season.id) })); }} />}</View>)}<Button secondary label="＋ Añadir temporada" onPress={() => setDraft({ ...draft, seasons: [...draft.seasons, { id: uid(), name: `Temporada ${draft.seasons.length + 1}`, episodesWatched: 0, totalEpisodes: null }] })} /><Text style={s.section}>Próxima temporada</Text><Field label="Nombre o nota del estreno" placeholder="Temporada 3 · fecha por confirmar" value={draft.nextSeason.label} onChangeText={label => setDraft({ ...draft, nextSeason: { ...draft.nextSeason, label } })} /><Field label="Fecha (AAAA-MM-DD, opcional)" placeholder="2027-04-15" value={draft.nextSeason.date} onChangeText={date => setDraft({ ...draft, nextSeason: { ...draft.nextSeason, date } })} /><Field label="Hora del aviso (24 h: HH:MM)" placeholder="18:30" value={draft.nextSeason.time} maxLength={5} autoCorrect={false} autoCapitalize="none" onChangeText={time => setDraft({ ...draft, nextSeason: { ...draft.nextSeason, time } })} /><Text style={s.muted}>Se usa la hora local del teléfono. Cada serie puede tener una hora diferente.</Text><View style={s.row}><Text style={[s.body, { flex: 1 }]}>Activar aviso de ese estreno</Text><Switch accessibilityLabel="Activar aviso de estreno" value={draft.nextSeason.enabled} onValueChange={enabled => setDraft({ ...draft, nextSeason: { ...draft.nextSeason, enabled } })} trackColor={{ true: C.purple }} /></View><Button label={busy ? 'Guardando…' : 'Guardar cambios'} disabled={busy} onPress={saveDraft} /><Button secondary disabled={busy} label="Cancelar" onPress={() => setDraft(null)} /></>}</ScrollView></KeyboardAvoidingView></SafeAreaView></Modal>
  </SafeAreaView>;
}
export default function App() { return <SafeAreaProvider><Main /></SafeAreaProvider>; }
const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.bg }, content: { padding: 18, paddingBottom: 36, gap: 12 }, contentTop: { paddingHorizontal: 18, paddingTop: 12 },
  logo: { width: 44, height: 44, borderRadius: 10 }, organizer: { backgroundColor: C.panel, borderWidth: 1, borderColor: C.line, borderRadius: 12, padding: 12, gap: 10, marginBottom: 10 },
  header: { padding: 18, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }, brand: { color: C.text, fontSize: 23, fontWeight: '900', letterSpacing: 2 },
  heading: { color: C.text, fontSize: 24, fontWeight: '800', marginBottom: 6 }, section: { color: C.text, fontSize: 18, fontWeight: '700', marginTop: 16 },
  muted: { color: C.muted, fontSize: 12, lineHeight: 19 }, body: { color: C.text, fontSize: 14, lineHeight: 23 }, accent: { color: C.purple, fontSize: 12, fontWeight: '700' }, date: { color: C.green, fontSize: 12, lineHeight: 20 },
  button: { minHeight: 44, backgroundColor: C.purple, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, justifyContent: 'center', alignItems: 'center' }, secondary: { backgroundColor: C.panel, borderColor: C.line, borderWidth: 1 }, buttonText: { color: '#160D2A', fontSize: 12, fontWeight: '800' },
  tabs: { flexDirection: 'row', marginHorizontal: 18, backgroundColor: C.panel, padding: 4, borderRadius: 14 }, tab: { flex: 1, alignItems: 'center', paddingVertical: 12, borderRadius: 10 },
  card: { backgroundColor: C.panel, padding: 12, borderRadius: 16, borderWidth: 1, borderColor: C.line, flexDirection: 'row', gap: 12, alignItems: 'center' }, cardTitle: { color: C.text, fontSize: 14, lineHeight: 20, fontWeight: '700' },
  poster: { width: 66, height: 96, borderRadius: 10, backgroundColor: '#2D2347' }, largePoster: { width: 100, height: 150 }, placeholder: { alignItems: 'center', justifyContent: 'center' }, placeholderText: { color: C.purple, fontSize: 32, fontWeight: '800' },
  input: { color: C.text, backgroundColor: C.panel, borderWidth: 1, borderColor: C.line, borderRadius: 12, padding: 12, minHeight: 48, fontSize: 14 }, label: { color: C.muted, fontSize: 12, marginBottom: 7 },
  row: { flexDirection: 'row', gap: 12, alignItems: 'center' }, wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 }, filters: { gap: 8, paddingVertical: 10 }, season: { backgroundColor: C.panel, borderRadius: 14, padding: 14, gap: 12 }, result: { backgroundColor: C.panel, borderRadius: 14, padding: 12, gap: 12 },
  error: { color: C.red, padding: 12, lineHeight: 22 }, notice: { color: C.green, padding: 16, fontSize: 12, lineHeight: 19 }, empty: { color: C.muted, paddingVertical: 30, textAlign: 'center' }
});
