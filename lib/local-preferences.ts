// --- START OF FILE lib/local-preferences.ts ---
import { useState, useEffect } from 'react';

export function useLocalPreferences() {
  const [hiddenIds, setHiddenIds] = useState<Set<string>>(new Set());
  const [pinnedIds, setPinnedIds] = useState<Set<string>>(new Set());
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    const hidden = localStorage.getItem('sui-clean-hidden');
    const pinned = localStorage.getItem('sui-clean-pinned');
    if (hidden) setHiddenIds(new Set(JSON.parse(hidden)));
    if (pinned) setPinnedIds(new Set(JSON.parse(pinned)));
    setIsLoaded(true);
  }, []);

  const toggleHide = (id: string) => {
    const next = new Set(hiddenIds);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setHiddenIds(next);
    localStorage.setItem('sui-clean-hidden', JSON.stringify(Array.from(next)));
  };

  const togglePin = (id: string) => {
    const next = new Set(pinnedIds);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setPinnedIds(next);
    localStorage.setItem('sui-clean-pinned', JSON.stringify(Array.from(next)));
  };

  return { hiddenIds, pinnedIds, toggleHide, togglePin, isLoaded };
}