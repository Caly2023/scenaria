import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import type { ExtractedData } from '../types';

/** One message of the discovery chat (HomePage → DiscoveryFlow). */
export interface DiscoveryMessage {
  id: string;
  role: 'user' | 'model';
  content: string;
}

export interface DiscoverySession {
  messages: DiscoveryMessage[];
  extractedData: ExtractedData | null;
  lastIdea: string;
  updatedAt: number;
}

export interface DiscoveryState {
  sessions: Record<string, DiscoverySession>;
  currentIdea: string | null;
}

const initialState: DiscoveryState = {
  sessions: {},
  currentIdea: null,
};

/**
 * Key of a discovery session. DiscoveryFlow still reads `sessions[idea.substring(0, 50)]` directly, so the key
 * stays the 50-character prefix until it reads through `selectDiscoverySession`.
 */
export const discoverySessionKey = (idea: string): string => idea.substring(0, 50);

const discoverySlice = createSlice({
  name: 'discovery',
  initialState,
  reducers: {
    setSession: (state, action: PayloadAction<{ idea: string; messages: DiscoveryMessage[]; extractedData: ExtractedData | null }>) => {
      const { idea, messages, extractedData } = action.payload;
      state.sessions[discoverySessionKey(idea)] = {
        messages,
        extractedData,
        lastIdea: idea,
        updatedAt: Date.now(),
      };
    },
    setCurrentIdea: (state, action: PayloadAction<string | null>) => {
      state.currentIdea = action.payload;
    },
    clearSession: (state, action: PayloadAction<string>) => {
      delete state.sessions[discoverySessionKey(action.payload)];
    },
    resetDiscovery: () => initialState,
    /** Restores the signed-in user's saved discovery state (store/discoveryPersistence.ts). */
    hydrateDiscovery: (_state, action: PayloadAction<DiscoveryState>) => action.payload,
  },
});

export const { setSession, setCurrentIdea, clearSession, resetDiscovery, hydrateDiscovery } = discoverySlice.actions;
export default discoverySlice.reducer;

export const selectCurrentIdea = (state: { discovery: DiscoveryState }) => state.discovery.currentIdea;
export const selectDiscoverySession = (state: { discovery: DiscoveryState }, idea: string): DiscoverySession | undefined =>
  state.discovery.sessions[discoverySessionKey(idea)];
