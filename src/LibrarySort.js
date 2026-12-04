import React from 'react';
import {Text,View} from 'react-native';
import {Choice,Sheet,useAppearance} from './ui';
export const LOCAL_SORTS=[['newest','Más recientes'],['oldest','Más antiguos'],['alpha','Nombre (A–Z)'],['episodesDesc','Más capítulos'],['episodesAsc','Menos capítulos']];
export default function LibrarySort({visible,value,onSelect,onClose}){const {s}=useAppearance();return <Sheet visible={visible} title="Ordenar mi biblioteca" onClose={onClose}><Text style={s.muted}>Orden aplicado a los resultados de búsqueda. Las series sin fecha de incorporación o sin total de capítulos conocido aparecen al final.</Text><View style={{gap:10}}>{LOCAL_SORTS.map(([key,label])=><Choice key={key} label={label} active={value===key} onPress={()=>onSelect(key)}/>)}</View><Text style={s.muted}>Los capítulos se calculan sumando el total de todas las temporadas.</Text></Sheet>;}
