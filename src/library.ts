import { useState } from 'react';

export function useStored<T extends unknown[] | boolean | string>(key: string, initial: T) {
  const [value, setValue] = useState<T>(() => {
    try {
      const stored = JSON.parse(localStorage.getItem('forge.' + key) ?? 'null');
      return (Array.isArray(initial) ? Array.isArray(stored) : typeof stored === typeof initial) ? stored as T : initial;
    } catch { return initial; }
  });
  function update(next: T) {
    setValue(next);
    try { localStorage.setItem('forge.' + key, JSON.stringify(next)); } catch { /* storage unavailable */ }
  }
  return [value, update] as const;
}

export type SavedBuild = { address: string; name: string; id?: string; updated?: string; thumbnails?: string[]; portrait?: string };
export type Collected = { hero: string; id: number; slot: string; name: string; icon?: string; rarity: string };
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
