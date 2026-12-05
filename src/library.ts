import { useEffect, useState } from 'react';

export function useStored<T extends unknown[] | boolean>(key: string, initial: T, requireDisk = false) {
  const storageKey = 'forge.' + key;
  const [value, setValue] = useState<T>(() => {
    try {
      const stored = JSON.parse(localStorage.getItem(storageKey) ?? 'null');
      return (Array.isArray(initial) ? Array.isArray(stored) : typeof stored === 'boolean') ? stored as T : initial;
    } catch { return initial; }
  });
  const isList = Array.isArray(initial);
  useEffect(() => {
    const changed = (event: StorageEvent) => {
      if (event.key !== storageKey || event.newValue === null) return;
      try {
        const stored = JSON.parse(event.newValue);
        if (isList ? Array.isArray(stored) : typeof stored === 'boolean') setValue(stored as T);
      } catch { /* Invalid data from another tab. */ }
    };
    window.addEventListener('storage', changed);
    return () => window.removeEventListener('storage', changed);
  }, [storageKey, isList]);
  function update(next: T) {
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
      setValue(next);
      return true;
    } catch {
      if (!requireDisk) setValue(next);
      return false;
    }
  }
  return [value, update] as const;
}

export type SavedBuild = { address: string; name: string; id?: string; updated?: string; thumbnails?: string[]; portrait?: string };
export type Collected = { hero: string; id: number; slot: string; name: string; icon?: string; rarity: string };
export function newBuildId() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
}

export function lastOutfit() {
  try { return sharedOutfit(localStorage.getItem('forge.lastOutfit') ?? ''); }
  catch { return undefined; }
}

export function rememberOutfit(address: string) {
  try { localStorage.setItem('forge.lastOutfit', address); } catch { /* storage unavailable */ }
}
const gearPart = /^([a-z][a-z0-9_]*)=(\d+)(?:\.(\d+))?(?:~(\w+))?(?:!(\d+))?(?:\^(\d+))?$/i;

export function sharedOutfit(hash: string) {
  if (hash.length > 2048) return;
  try {
    const [hero, gear, extra] = decodeURIComponent(hash.slice(1)).split('/');
    if (!/^[a-z][a-z0-9_]*$/.test(hero) || extra !== undefined) return;
    return { hero, address: '#' + hero + (gear ? '/' + gear.split(',').filter(part => gearPart.test(part)).join(',') : '') };
  } catch { return undefined; }
}

export type ForgeOutfit = {hero: string; worn: Record<string, [number, number]>; gems: Record<string, string>; unusual: Record<string, number>; kinetic: Record<string, number>};

export function parseForgeOutfit(hash: string): ForgeOutfit | undefined {
  const link = sharedOutfit(hash);
  if (!link) return;
  const outfit = {
    hero: link.hero,
    worn: Object.create(null) as Record<string, [number, number]>,
    gems: Object.create(null) as Record<string, string>,
    unusual: Object.create(null) as Record<string, number>,
    kinetic: Object.create(null) as Record<string, number>,
  };
  for (const part of link.address.split('/')[1]?.split(',') ?? []) {
    const match = gearPart.exec(part);
    if (!match) continue;
    const [, slot, id, style, gem, unusual, kinetic] = match;
    outfit.worn[slot] = [Number(id), Number(style ?? 0)];
    if (gem) outfit.gems[slot] = gem;
    if (unusual) outfit.unusual[slot] = Number(unusual);
    if (kinetic) outfit.kinetic[slot] = Number(kinetic);
  }
  return outfit;
}
