import { useEffect, useState } from 'react';
import { Platform } from 'react-native';
import * as AppleAuthentication from 'expo-apple-authentication';
import { CryptoDigestAlgorithm, digestStringAsync, randomUUID } from 'expo-crypto';
import { GoogleSignin, isSuccessResponse } from '@react-native-google-signin/google-signin';
import {
  GoogleAuthProvider,
  OAuthProvider,
  deleteUser,
  onAuthStateChanged,
  reauthenticateWithCredential,
  signInWithCredential,
  signOut as firebaseSignOut,
  type User,
} from '@react-native-firebase/auth';
import { auth } from './firebase';

export type { User };

/**
 * The OAuth "Web client" of the Firebase project (Authentication, Google
 * provider): Android needs it to receive an ID token for Firebase. On iOS the
 * client comes from GoogleService-Info.plist.
 */
const GOOGLE_WEB_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;

let googleConfigured = false;
function configureGoogle() {
  if (googleConfigured) return;
  GoogleSignin.configure(GOOGLE_WEB_CLIENT_ID ? { webClientId: GOOGLE_WEB_CLIENT_ID } : {});
  googleConfigured = true;
}

/** Signs in or out as the auth state changes; `undefined` until Firebase has answered. */
export function useAuthUser(): User | null | undefined {
  const [user, setUser] = useState<User | null | undefined>(() => auth.currentUser ?? undefined);
  useEffect(() => onAuthStateChanged(auth, setUser), []);
  return user;
}

export class SignInCancelled extends Error {
  constructor() {
    super('Sign-in cancelled');
    this.name = 'SignInCancelled';
  }
}

async function googleCredential() {
  configureGoogle();
  if (Platform.OS === 'android') await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
  const response = await GoogleSignin.signIn();
  if (!isSuccessResponse(response)) throw new SignInCancelled();
  const idToken = response.data.idToken;
  if (!idToken) throw new Error('Google returned no ID token (EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID missing?)');
  return GoogleAuthProvider.credential(idToken);
}

async function appleCredential() {
  // A hashed nonce goes to Apple; Firebase checks the raw one.
  const rawNonce = randomUUID();
  const hashedNonce = await digestStringAsync(CryptoDigestAlgorithm.SHA256, rawNonce);
  try {
    const result = await AppleAuthentication.signInAsync({
      requestedScopes: [AppleAuthentication.AppleAuthenticationScope.FULL_NAME, AppleAuthentication.AppleAuthenticationScope.EMAIL],
      nonce: hashedNonce,
    });
    if (!result.identityToken) throw new Error('Apple returned no identity token');
    return new OAuthProvider('apple.com').credential({ idToken: result.identityToken, rawNonce });
  } catch (error) {
    if ((error as { code?: string }).code === 'ERR_REQUEST_CANCELED') throw new SignInCancelled();
    throw error;
  }
}

export async function signInWithGoogle(): Promise<void> {
  await signInWithCredential(auth, await googleCredential());
}

export async function signInWithApple(): Promise<void> {
  await signInWithCredential(auth, await appleCredential());
}

export function isAppleSignInAvailable(): Promise<boolean> {
  return Platform.OS === 'ios' ? AppleAuthentication.isAvailableAsync() : Promise.resolve(false);
}

export async function signOut(): Promise<void> {
  if (googleConfigured || auth.currentUser?.providerData.some((p) => p.providerId === 'google.com')) {
    configureGoogle();
    await GoogleSignin.signOut().catch(() => undefined);
  }
  await firebaseSignOut(auth);
}

/**
 * Deletes the Firebase account. Firebase asks for a recent sign-in first: the
 * user signs in again with the same provider, then the account goes.
 */
export async function deleteAccount(): Promise<void> {
  const user = auth.currentUser;
  if (!user) return;
  try {
    await deleteUser(user);
  } catch (error) {
    if ((error as { code?: string }).code !== 'auth/requires-recent-login') throw error;
    const provider = user.providerData[0]?.providerId;
    const credential = provider === 'apple.com' ? await appleCredential() : await googleCredential();
    await reauthenticateWithCredential(user, credential);
    await deleteUser(user);
  }
  await GoogleSignin.signOut().catch(() => undefined);
}
