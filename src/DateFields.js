import React from 'react';
import { Platform,Text,View } from 'react-native';
import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { isDate,isTime } from './library.cjs';
import { Button,Field,useAppearance } from './ui';
export function DateField({value,onChange,onClear}){
  const {s}=useAppearance();
  const pick=()=>{
    const parts=isDate(value)?value.split('-').map(Number):null;
    DateTimePickerAndroid.open({mode:'date',display:'calendar',value:parts?new Date(parts[0],parts[1]-1,parts[2],12):new Date(),onChange:(event,date)=>{
      if(event.type==='set'&&date)onChange(`${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`);
    }});
  };
  if(Platform.OS!=='android')return <Field label="Fecha (AAAA-MM-DD, opcional)" value={value} onChangeText={onChange}/>;
  return <View style={{gap:8}}><Text style={s.label}>Fecha de la próxima temporada</Text><Button secondary label={value?`Fecha: ${value}`:'Elegir fecha en el calendario'} onPress={pick}/>{!!value&&<Button secondary label="Quitar fecha y aviso" onPress={onClear||(()=>onChange(''))}/>}</View>;
}
export function TimeField({value,onChange,label='Hora del aviso'}){
  const {s}=useAppearance();
  const pick=()=>{
    const parts=(isTime(value)?value:'09:00').split(':').map(Number),date=new Date();date.setHours(parts[0],parts[1],0,0);
    DateTimePickerAndroid.open({mode:'time',display:'clock',is24Hour:true,value:date,onChange:(event,time)=>{if(event.type==='set'&&time)onChange(`${String(time.getHours()).padStart(2,'0')}:${String(time.getMinutes()).padStart(2,'0')}`);}});
  };
  if(Platform.OS!=='android')return <Field label={label} value={value} onChangeText={onChange}/>;
  return <View style={{gap:8}}><Text style={s.label}>{label}</Text><Button secondary label={`Elegir hora: ${value}`} onPress={pick}/></View>;
}
