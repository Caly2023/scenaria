import { useEffect, useRef, useState } from 'react';

/** Copies text to the clipboard; `copiedKey` names what was copied for two seconds. */
export function useCopy() {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => () => clearTimeout(timer.current), []);

  const copy = async (text: string, key = 'default') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setCopiedKey(null), 2000);
      return true;
    } catch (error) {
      console.warn('Copy failed:', error);
      return false;
    }
  };

  return { copy, copiedKey };
}
