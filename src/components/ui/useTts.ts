import { useEffect, useRef, useState } from 'react';
import { ttsService } from '@/services/ttsService';

/** Reads a text aloud; tapping the same item again stops it. One voice at a time. */
export function useTts() {
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const currentId = useRef<string | null>(null);

  // Leaving the screen stops what this screen was reading.
  useEffect(
    () => () => {
      if (currentId.current && ttsService.isSpeaking(currentId.current)) ttsService.cancel();
    },
    [],
  );

  const toggle = (id: string, text: string, languages: string[] = []) => {
    if (speakingId === id || ttsService.isSpeaking(id)) {
      ttsService.cancel();
      currentId.current = null;
      setSpeakingId(null);
      return;
    }
    currentId.current = id;
    setSpeakingId(id);
    ttsService.speak(text, id, languages, () => setSpeakingId((current) => (current === id ? null : current)));
  };

  return { speakingId, toggle };
}
