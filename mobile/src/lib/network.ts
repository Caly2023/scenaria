import { useSyncExternalStore } from 'react';
import { AppState } from 'react-native';
import NetInfo, { type NetInfoState } from '@react-native-community/netinfo';
import type { NetworkStatus } from '@shared/flowCaller';

/**
 * Connectivity as NetInfo last reported it. Only a definite "not connected"
 * counts as offline: an unknown state lets the request try.
 */
let offline = false;
const listeners = new Set<(offline: boolean) => void>();

function update(state: NetInfoState) {
  const next = state.isConnected === false || state.isInternetReachable === false;
  if (next === offline) return;
  offline = next;
  listeners.forEach((listener) => listener(offline));
}

NetInfo.addEventListener(update);
void NetInfo.fetch().then(update);
// A check cut short while the app was in the background may have said "offline".
AppState.addEventListener('change', (state) => {
  if (state === 'active') void NetInfo.refresh();
});

export const network: NetworkStatus = {
  isOffline: () => offline,
  waitUntilOnline: (signal) =>
    new Promise<void>((resolve) => {
      if (!offline || signal?.aborted) {
        resolve();
        return;
      }
      const done = () => {
        listeners.delete(onChange);
        signal?.removeEventListener('abort', done);
        resolve();
      };
      const onChange = (isOffline: boolean) => {
        if (!isOffline) done();
      };
      listeners.add(onChange);
      signal?.addEventListener('abort', done, { once: true });
    }),
};

function subscribe(onChange: () => void) {
  const listener = () => onChange();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** True while the phone is definitely offline. */
export function useIsOffline(): boolean {
  return useSyncExternalStore(subscribe, () => offline);
}
