import React, { createContext, useContext, useMemo, useEffect, useState } from 'react';
import { ActivityIndicator, Image, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View, useColorScheme } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { coverCache } from './offline';
import { progress } from './library.cjs';
import { DEFAULTS, palette } from './preferences.cjs';
export const C=palette(DEFAULTS);
export function Icon({
  name,
  size = 22,
  color
}) {
  const {C,s,prefs}=useAppearance();
  return <Ionicons name={name} size={size} color={color || C.muted} />;
}
export function IconButton({
  name,
  label,
  onPress,
  active,
  disabled,
  size = 24
}) {
  const {C,s,prefs}=useAppearance();
  return <TouchableOpacity accessibilityRole="button" accessibilityLabel={label} accessibilityState={{
    disabled: !!disabled,
    selected: !!active
  }} disabled={disabled} onPress={onPress} style={s.iconButton}><Icon name={name} size={size} color={active ? C.purple : C.muted} /></TouchableOpacity>;
}
export function Button({
  label,
  onPress,
  secondary,
  disabled
}) {
  const {C,s,prefs}=useAppearance();
  return <TouchableOpacity accessibilityRole="button" disabled={disabled} onPress={onPress} style={[s.button, secondary && s.secondary, disabled && {
    opacity: .45
  }]}><Text style={[s.buttonText, secondary && {
      color: C.purple
    }]}>{label}</Text></TouchableOpacity>;
}
export function Choice({
  label,
  active,
  onPress
}) {
  const {C,s,prefs}=useAppearance();
  return <TouchableOpacity accessibilityRole="button" accessibilityState={{
    selected: !!active
  }} onPress={onPress} style={[s.choice, active && s.choiceActive]}><Text style={[s.choiceText, active && {
      color: C.onAccent
    }]}>{label}</Text></TouchableOpacity>;
}
export function Field({
  label,
  ...props
}) {
  const {C,s,prefs}=useAppearance();
  return <View style={{
    gap: 7
  }}><Text style={s.label}>{label}</Text><TextInput accessibilityLabel={label} placeholderTextColor={C.muted} style={[s.input, props.multiline && {
      minHeight: 110,
      textAlignVertical: 'top'
    }]} {...props} /></View>;
}
export function Sheet({
  visible,
  title,
  onClose,
  children,
  contentKey,
  scroll = true
}) {
  const {C,s,prefs}=useAppearance();
  return <Modal visible={visible} animationType="slide" onRequestClose={onClose}><SafeAreaView style={s.safe}><View style={s.sheetHeader}><Text style={s.section}>{title}</Text><IconButton name="close" label={`Cerrar ${title}`} onPress={onClose} /></View><KeyboardAvoidingView style={{
        flex: 1
      }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>{scroll ? <ScrollView key={contentKey} keyboardShouldPersistTaps="handled" contentContainerStyle={s.content}>{children}</ScrollView> : children}</KeyboardAvoidingView></SafeAreaView></Modal>;
}
export function Poster({
  item,
  large = false,
  style
}) {
  const {C,s,prefs}=useAppearance();
  const [uri, setUri] = useState(item.coverImage);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    setUri(item.coverImage);
    setFailed(false);
    if (item.coverImage) (async () => {
      try {
        const local = await coverCache.get(item.coverImage);
        if (local && active) {
          setUri(local);
          setFailed(false);
        }
        if (!local) {
          const saved = await coverCache.cache(item.coverImage);
          if (saved && active) {
            setUri(saved);
            setFailed(false);
          }
        }
      } catch {/* The online cover remains usable when caching fails. */}
    })();
    return () => {
      active = false;
    };
  }, [item.coverImage]);
  const onError = () => {
    if (uri !== item.coverImage) setUri(item.coverImage);else setFailed(true);
  };
  return uri && !failed ? <Image accessibilityLabel={`Portada de ${item.title}`} source={{
    uri
  }} onError={onError} style={[s.poster, large && s.largePoster, style]} /> : <View style={[s.poster, s.placeholder, large && s.largePoster, style]}><Text style={s.placeholderText}>{(item.title||'Anime').slice(0, 1)}</Text></View>;
}
export function Card({
  item,
  onPress,
  onFavorite,
  disabled
}) {
  const {C,s,prefs}=useAppearance();
  return <View style={s.card}><TouchableOpacity accessibilityRole="button" accessibilityLabel={`Abrir ${item.title}`} onPress={onPress} style={s.cardBody}><Poster item={item} /><View style={{
        flex: 1,
        gap: 5
      }}><Text numberOfLines={prefs.cardDensity === 'compact' ? 1 : undefined} style={s.cardTitle}>{item.title}</Text>{prefs.cardDensity !== 'compact' && <Text numberOfLines={2} style={s.muted}>{item.genre}</Text>}<Text style={s.accent}>{item.status} · {item.score == null ? 'Sin nota' : `${item.score}/10`}</Text><Text style={s.muted}>{progress(item)} episodios · {item.seasons.length} temporada(s)</Text>{!!item.nextSeason.date && <Text style={s.date}>{item.nextSeason.date}{item.nextSeason.enabled ? ` · ${item.nextSeason.time}` : ''}</Text>}</View></TouchableOpacity>{onFavorite && <IconButton name={item.favorite ? 'star' : 'star-outline'} label={item.favorite ? `Quitar ${item.title} de favoritos` : `Marcar ${item.title} como favorito`} active={item.favorite} onPress={onFavorite} disabled={disabled} size={20} />}</View>;
}
function makeStyles(C,prefs) { const base={
  safe: {
    flex: 1,
    backgroundColor: C.bg
  },
  content: {
    padding: 18,
    paddingBottom: 30,
    gap: 14
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10
  },
  wrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8
  },
  heading: {
    color: C.text,
    fontSize: 24,
    fontWeight: '800',
    lineHeight: 31
  },
  section: {
    color: C.text,
    fontSize: 18,
    fontWeight: '700'
  },
  muted: {
    color: C.muted,
    fontSize: 12,
    lineHeight: 19
  },
  body: {
    color: C.text,
    fontSize: 14,
    lineHeight: 22
  },
  accent: {
    color: C.purple,
    fontSize: 12,
    fontWeight: '700'
  },
  date: {
    color: C.green,
    fontSize: 12,
    lineHeight: 20
  },
  button: {
    minHeight: 46,
    backgroundColor: C.purple,
    borderRadius: 13,
    paddingHorizontal: 15,
    paddingVertical: 13,
    justifyContent: 'center',
    alignItems: 'center'
  },
  secondary: {
    backgroundColor: C.panel,
    borderColor: C.line,
    borderWidth: 1
  },
  buttonText: {
    color: C.onAccent,
    fontSize: 13,
    fontWeight: '800'
  },
  iconButton: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center'
  },
  choice: {
    paddingHorizontal: 13,
    paddingVertical: 11,
    backgroundColor: C.panel,
    borderWidth: 1,
    borderColor: C.line,
    borderRadius: 12,
    minHeight: 42,
    justifyContent: 'center'
  },
  choiceActive: {
    backgroundColor: C.purple,
    borderColor: C.purple
  },
  choiceText: {
    color: C.muted,
    fontSize: 12,
    fontWeight: '600'
  },
  input: {
    color: C.text,
    backgroundColor: C.panel,
    borderWidth: 1,
    borderColor: C.line,
    borderRadius: 12,
    padding: 13,
    minHeight: 48,
    fontSize: 14
  },
  label: {
    color: C.muted,
    fontSize: 12
  },
  sheetHeader: {
    paddingLeft: 18,
    paddingRight: 10,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
    borderColor: C.line
  },
  card: {
    backgroundColor: C.panel,
    padding: 12,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: C.line,
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 10
  },
  cardBody: {
    flex: 1,
    flexDirection: 'row',
    gap: 13,
    alignItems: 'center'
  },
  cardTitle: {
    color: C.text,
    fontSize: 14,
    lineHeight: 21,
    fontWeight: '700'
  },
  poster: {
    width: 64,
    height: 94,
    borderRadius: 10,
    backgroundColor: C.highlight
  },
  largePoster: {
    width: 105,
    height: 158
  },
  placeholder: {
    alignItems: 'center',
    justifyContent: 'center'
  },
  placeholderText: {
    color: C.purple,
    fontSize: 30,
    fontWeight: '800'
  },
  panel: {
    padding: 15,
    gap: 12,
    backgroundColor: C.panel,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: C.line
  },
  error: {
    color: C.red,
    fontSize: 13,
    lineHeight: 21
  },
  notice: {
    color: C.green,
    fontSize: 12,
    lineHeight: 19
  },
  empty: {
    color: C.muted,
    paddingVertical: 28,
    textAlign: 'center',
    lineHeight: 22
  },
  header: {
    paddingHorizontal: 18,
    paddingTop: 10,
    paddingBottom: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12
  },
  logo: {
    width: 43,
    height: 43,
    borderRadius: 10
  },
  brand: {
    color: C.text,
    fontSize: 24,
    fontWeight: '900',
    letterSpacing: 1.4
  },
  tabs: {
    flexDirection: 'row',
    marginHorizontal: 18,
    marginBottom: 12,
    padding: 4,
    backgroundColor: C.panel,
    borderRadius: 15
  },
  tab: {
    flex: 1,
    minHeight: 42,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 11
  },
  tabActive: {
    backgroundColor: C.highlight
  },
  bottomBar: {
    backgroundColor: C.panel,
    borderTopWidth: 1,
    borderColor: C.line,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingVertical: 4
  },
  bottomItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 55,
    gap: 2
  },
  bottomLabel: {
    color: C.muted,
    fontSize: 10
  },
  menuBackdrop: {
    flex: 1,
    backgroundColor: '#00000066'
  },
  menu: {
    position: 'absolute',
    right: 18,
    width: 190,
    borderRadius: 16,
    backgroundColor: C.panel,
    borderWidth: 1,
    borderColor: C.line,
    padding: 6,
    elevation: 12
  },
  menuItem: {
    flexDirection: 'row',
    gap: 12,
    paddingHorizontal: 12,
    minHeight: 52,
    alignItems: 'center'
  },
  calendarGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap'
  },
  calendarCell: {
    width: '14.2857%',
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
    gap: 3
  },
  calendarDay: {
    color: C.text,
    fontSize: 13
  },
  dot: {
    height: 4,
    width: 4,
    borderRadius: 3,
    backgroundColor: C.purple
  },
  resumeCard: {
    width: 254,
    padding: 14,
    backgroundColor: C.highlight,
    borderRadius: 16,
    borderColor: C.line,
    borderWidth: 1,
    gap: 12
  }
};
for(const value of Object.values(base)){if(value.fontSize)value.fontSize*=prefs.textScale;if(value.lineHeight)value.lineHeight*=prefs.textScale;}
if(prefs.cardDensity==='compact'){base.poster.width=44;base.poster.height=64;base.card.padding=10;base.cardBody.gap=10;}
return StyleSheet.create(base);}
export const s=makeStyles(C,DEFAULTS);
const Appearance=createContext({C,s,prefs:DEFAULTS});
export function useAppearance(){return useContext(Appearance);}
export function AppearanceProvider({prefs,children}){const system=useColorScheme();const value=useMemo(()=>{const C=palette(prefs,system);return{C,s:makeStyles(C,prefs),prefs};},[prefs,system]);return <Appearance.Provider value={value}>{children}</Appearance.Provider>;}
