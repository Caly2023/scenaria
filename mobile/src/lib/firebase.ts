import { getApp } from '@react-native-firebase/app';
import { getAuth } from '@react-native-firebase/auth';
import { getFirestore } from '@react-native-firebase/firestore';

/**
 * The same Firebase project and named Firestore database as the website
 * (firebase-applet-config.json at the repository root). The native SDK keeps
 * the user signed in and a persistent copy of the data on the device: the app
 * opens offline, shows what it last saw, and queues writes until the network
 * comes back.
 */
export const FIRESTORE_DATABASE_ID = 'ai-studio-ad8f0eb5-0e5f-48f1-9984-b76ef9a9b136';

export const auth = getAuth();
export const db = getFirestore(getApp(), FIRESTORE_DATABASE_ID);
