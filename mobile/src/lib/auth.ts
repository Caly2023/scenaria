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
  revokeToken,
  signInWithCredential,
  signOut as firebaseSignOut,
  type User,
} from '@react-native-firebase/auth';
import { waitForPendingWrites } from '@react-native-firebase/firestore';
import { auth, db } from './firebase';
import { network } from './network';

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

/** What to call the user: their name, else their address, unless it is the one Apple makes up to hide theirs. */
export function accountName(user: User | null | undefined): string {
  if (user?.displayName) return user.displayName;
  return user?.email && !user.email.endsWith('@privaterelay.appleid.com') ? user.email : '';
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

/** `authorizationCode` lets the account give up its Apple access when it is deleted. */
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
    // Apple gives the name once, the first time: Firebase keeps it with the account.
    const credential = new OAuthProvider('apple.com').credential({ idToken: result.identityToken, rawNonce, fullName: result.fullName ?? undefined });
    return { credential, authorizationCode: result.authorizationCode };
  } catch (error) {
    if ((error as { code?: string }).code === 'ERR_REQUEST_CANCELED') throw new SignInCancelled();
    throw error;
  }
}

export async function signInWithGoogle(): Promise<void> {
  await signInWithCredential(auth, await googleCredential());
}

export async function signInWithApple(): Promise<void> {
  await signInWithCredential(auth, (await appleCredential()).credential);
}

export function isAppleSignInAvailable(): Promise<boolean> {
  return Platform.OS === 'ios' ? AppleAuthentication.isAvailableAsync() : Promise.resolve(false);
}

/** How long sign-out waits for the last changes to reach the server. */
const LAST_CHANGES_MS = 3000;

export async function signOut(): Promise<void> {
  // Changes still on their way would otherwise wait on the phone for the next sign-in.
  if (!network.isOffline()) {
    await Promise.race([waitForPendingWrites(db).catch(() => undefined), new Promise((resolve) => setTimeout(resolve, LAST_CHANGES_MS))]);
  }
  await forgetGoogle();
  await firebaseSignOut(auth);
}

/** The next sign-in shows Google's account list again. */
async function forgetGoogle(): Promise<void> {
  if (!googleConfigured && !auth.currentUser?.providerData.some((p) => p.providerId === 'google.com')) return;
  configureGoogle();
  await GoogleSignin.signOut().catch(() => undefined);
}

/** The user confirmed with another Apple or Google account than theirs. */
export class WrongAccount extends Error {
  constructor() {
    super('Confirmed with another account');
    this.name = 'WrongAccount';
  }
}

const usesApple = (user: User) => Platform.OS === 'ios' && user.providerData.some((p) => p.providerId === 'apple.com');

/** Whom the user will confirm the deletion with. */
export function deletionProvider(): 'Apple' | 'Google' {
  return auth.currentUser && usesApple(auth.currentUser) ? 'Apple' : 'Google';
}

/**
 * Deletes the account for good. Firebase asks for a recent sign-in, so the user
 * confirms with Apple or Google first: if they give up there, nothing has been
 * touched. Then goes what they own (`eraseData`), and the account last.
 */
export async function deleteAccount(eraseData: (uid: string) => Promise<void>): Promise<void> {
  const user = auth.currentUser;
  if (!user) return;
  const { credential, authorizationCode } = usesApple(user) ? await appleCredential() : { credential: await googleCredential(), authorizationCode: null };
  try {
    await reauthenticateWithCredential(user, credential);
  } catch (error) {
    if ((error as { code?: string }).code === 'auth/user-mismatch') {
      await forgetGoogle();
      throw new WrongAccount();
    }
    throw error;
  }
  await eraseData(user.uid);
  if (authorizationCode) await revokeToken(auth, authorizationCode).catch((error: unknown) => console.warn('[auth] Apple access not revoked', error));
  await forgetGoogle();
  await deleteUser(user);
}
