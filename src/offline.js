import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as FileSystem from 'expo-file-system/legacy';
import { createCoverCache } from './coverCache.cjs';
export const offlineSupported = Platform.OS !== 'web' && !!FileSystem.documentDirectory;
export const coverCache = offlineSupported ? createCoverCache({ storage: AsyncStorage, fs: FileSystem, directory: `${FileSystem.documentDirectory}covers/` }) : { get: async () => null, cache: async () => null };
