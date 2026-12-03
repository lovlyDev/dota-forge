import { useState } from 'react';

export function useStored<T extends unknown[]>(key: string, initial: T) {
  const [value, setValue] = useState<T>(() => {
    try {
      const stored = JSON.parse(localStorage.getItem('forge.' + key) ?? 'null');
      return Array.isArray(stored) ? stored as T : initial;
    } catch { return initial; }
  });
  function update(next: T) {
    setValue(next);
    try { localStorage.setItem('forge.' + key, JSON.stringify(next)); } catch { /* storage unavailable */ }
  }
  return [value, update] as const;
}

export type SavedBuild = { address: string; name: string };
export type Collected = { hero: string; id: number; slot: string; name: string; icon?: string; rarity: string };

export function sharedOutfit(hash: string) {
  if (hash.length > 2048) return;
  try {
    const [hero, gear, extra] = decodeURIComponent(hash.slice(1)).split('/');
    const item = /^[a-z][a-z0-9_]*=\d+(?:\.\d+)?(?:~\w+)?(?:!\d+)?(?:\^\d+)?$/i;
    if (!/^[a-z][a-z0-9_]*$/.test(hero) || extra !== undefined) return;
    return { hero, address: '#' + hero + (gear ? '/' + gear.split(',').filter(part => item.test(part)).join(',') : '') };
  } catch { return undefined; }
}
