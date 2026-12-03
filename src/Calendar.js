import React, { useState } from 'react';
import { ScrollView, Text, TouchableOpacity, View } from 'react-native';
import { calendarMonth, monthPremieres, localDateKey } from './collection.cjs';
import { Button, Card, C, IconButton, s, useAppearance } from './ui';
export default function Calendar({
  header,
  library,
  onOpen,
  onScroll,
  topInset
}) {
  const {C,s}=useAppearance();
  const today = new Date();
  const [month, setMonth] = useState({
    year: today.getFullYear(),
    month: today.getMonth()
  });
  const [selected, setSelected] = useState(null);
  const items = monthPremieres(library, month.year, month.month);
  const cells = calendarMonth(month.year, month.month);
  function move(delta) {
    const date = new Date(month.year, month.month + delta, 1, 12);
    setMonth({
      year: date.getFullYear(),
      month: date.getMonth()
    });
    setSelected(null);
  }
  const title = new Date(month.year, month.month, 1, 12).toLocaleDateString('es', {
    month: 'long',
    year: 'numeric'
  });
  return <ScrollView onScroll={onScroll} scrollEventThrottle={16} contentContainerStyle={[s.content, {
    paddingTop: topInset
  }]}>{header}<Text style={s.heading}>Calendario de estrenos</Text><Text style={s.muted}>Tus fechas de próximas temporadas. Elige un día para ver sus series.</Text><View style={s.panel}><View style={[s.row, {
        justifyContent: 'space-between'
      }]}><IconButton name="chevron-back" label="Mes anterior" onPress={() => move(-1)} /><Text style={[s.section, {
          textTransform: 'capitalize'
        }]}>{title}</Text><IconButton name="chevron-forward" label="Mes siguiente" onPress={() => move(1)} /></View><View style={s.calendarGrid}>{['L', 'M', 'X', 'J', 'V', 'S', 'D'].map((day, i) => <View key={i} style={[s.calendarCell, {
          height: 28
        }]}><Text style={s.muted}>{day}</Text></View>)}{cells.map((cell, i) => cell ? <TouchableOpacity key={cell.key} accessibilityRole="button" accessibilityLabel={`${cell.key}${items.some(x => x.nextSeason.date === cell.key) ? ', con estrenos' : ''}`} accessibilityState={{
          selected: selected === cell.key
        }} onPress={() => setSelected(cell.key)} style={[s.calendarCell, selected === cell.key && {
          backgroundColor: C.highlight
        }, cell.key === localDateKey(today) && {
          borderWidth: 1,
          borderColor: C.purple
        }]}><Text style={s.calendarDay}>{cell.day}</Text>{items.some(x => x.nextSeason.date === cell.key) && <View style={s.dot} />}</TouchableOpacity> : <View key={`empty-${i}`} style={s.calendarCell} />)}</View><Button secondary label="Ver todo el mes" onPress={() => setSelected(null)} /></View><Text style={s.section}>{selected || 'Estrenos del mes'}</Text>{(selected ? items.filter(x => x.nextSeason.date === selected) : items).map(item => <View key={item.id}><Card item={item} onPress={() => onOpen(item.id)} /><Text style={s.muted}>{item.nextSeason.enabled ? `Aviso a las ${item.nextSeason.time}${item.nextSeason.advanceDays ? ` y ${item.nextSeason.advanceDays} día(s) antes` : ''}` : 'Sin aviso activado'}</Text></View>)}{!(selected ? items.filter(x => x.nextSeason.date === selected) : items).length && <Text style={s.empty}>No hay estrenos guardados para {selected ? 'este día' : 'este mes'}.</Text>}</ScrollView>;
}
