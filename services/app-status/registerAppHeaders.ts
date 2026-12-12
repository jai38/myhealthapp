// Registers this build's version and platform for every request (Phase 10 D11). Imported once by the
// app root, ahead of any request. Kept apart from appHeaders.ts so unit tests never load native modules.
import { Platform } from 'react-native';
import Constants from 'expo-constants';
import { buildAppHeaders, setAppHeaderProvider } from './appHeaders';

setAppHeaderProvider(() => buildAppHeaders(Constants.expoConfig?.version, Platform.OS));
