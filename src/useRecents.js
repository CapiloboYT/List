import {useEffect,useRef,useState} from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {createRecents,KEY} from './recents.cjs';
export default function useRecents(key=KEY){const [items,setItems]=useState([]),[error,setError]=useState(''),service=useRef(null);if(!service.current)service.current=createRecents(AsyncStorage,key,setItems);useEffect(()=>{service.current.load().catch(e=>setError(e.message));},[]);const call=method=>async value=>{try{await service.current[method](value);setError('');}catch(e){setError(e.message);}};return {items,error,add:call('add'),remove:call('remove'),clear:call('clear')};}
