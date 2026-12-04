import React from 'react';
import {Text,View} from 'react-native';
import {Button,Sheet,useAppearance} from './ui';
import {availableLists} from './organization.cjs';
import {progress} from './library.cjs';
export default function Profile({visible,onClose,library,onBackups}){const {s}=useAppearance();if(!visible)return null;return <Sheet visible={visible} title="Perfil" onClose={onClose}><Text style={s.heading}>Tu perfil local</Text><Text style={s.body}>Tu biblioteca está guardada en este dispositivo.</Text><View style={s.panel}><Text style={s.body}>{library.length} series · {library.filter(x=>x.favorite).length} favoritas</Text><Text style={s.body}>{availableLists(library).length} listas personales</Text><Text style={s.body}>{library.reduce((n,x)=>n+progress(x),0)} episodios vistos</Text></View><Text style={s.section}>Sincronización entre dispositivos</Text><Text style={s.muted}>La añadiremos en una próxima actualización. Por ahora no hay una cuenta conectada ni se envía tu biblioteca a la nube.</Text><Button secondary label="Abrir copias de seguridad" onPress={onBackups}/></Sheet>;}
