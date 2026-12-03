import { useEffect, useRef, useState } from 'react';
import type { Catalog, HeroViewer, Loadout, Worn } from 'dota-loadout';

export const assets = 'https://loadout.nyan.cafe/';
export type RosterHero = Awaited<ReturnType<Loadout['heroes']>>[number] & { roles?: string[] };

async function getJson<T>(path: string, signal?: AbortSignal): Promise<T> {
  const response = await fetch(new URL(path, assets), { signal });
  if (!response.ok) throw new Error(`Loadout: ${response.status}`);
  return response.json();
}

export function useForge() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const engine = useRef<Loadout | null>(null);
  const parseAddress = useRef<typeof import('dota-loadout').parseLoadout | null>(null);
  const pending = useRef(false);
  const previewTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const previewQueue = useRef(Promise.resolve());
  const previewSlot = useRef<string | null>(null);
  const timeline = useRef({ entries: [] as string[], at: -1 });
  const [historyPosition, setHistoryPosition] = useState({ undo: false, redo: false });
  const [address, setAddress] = useState('');
  const [previewing, setPreviewing] = useState(false);
  const [roster, setRoster] = useState<RosterHero[]>([]);
  const [rosterAttempt, setRosterAttempt] = useState(0);
  const [rosterError, setRosterError] = useState(false);
  const [hero, setHero] = useState('juggernaut');
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<'scene' | 'item'>();
  const [progress, setProgress] = useState<number>();
  const [worn, setWorn] = useState<Loadout['worn']>({});
  const [cosmetics, setCosmetics] = useState<{
    gems: Loadout['gems']; unusual: Loadout['unusual']; kinetic: Loadout['kinetic']; kinetics: Loadout['kinetics'];
  }>({ gems: {}, unusual: {}, kinetic: {}, kinetics: [] });
  const [palette, setPalette] = useState<Awaited<ReturnType<Loadout['gemColours']>>>([]);
  const [paused, setPaused] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [animation, setAnimation] = useState('');
  const [animations, setAnimations] = useState<HeroViewer['animations']>([]);

  useEffect(() => {
    const request = new AbortController();
    getJson<{ heroes: RosterHero[] }>('heroes/index.json', request.signal).then(result => {
      if (!request.signal.aborted) setRoster(result.heroes);
    }).catch(() => { if (!request.signal.aborted) setRosterError(true); });
    return () => request.abort();
  }, [rosterAttempt]);

  useEffect(() => () => {
    clearTimeout(previewTimer.current);
    engine.current?.viewer.dispose();
    engine.current = null;
  }, []);

  function sync(look: Loadout, record = true) {
    setWorn({ ...look.worn });
    setCosmetics({ gems: { ...look.gems }, unusual: { ...look.unusual }, kinetic: { ...look.kinetic }, kinetics: [...look.kinetics] });
    setAnimations([...look.viewer.animations]);
    const next = look.address;
    setAddress(next);
    history.replaceState(null, '', next);
    const h = timeline.current;
    if (record && h.entries[h.at] !== next) {
      h.entries = [...h.entries.slice(0, h.at + 1), next].slice(-60);
      h.at = h.entries.length - 1;
    }
    setHistoryPosition({ undo: h.at > 0, redo: h.at < h.entries.length - 1 });
  }

  async function restorePreview() {
    clearTimeout(previewTimer.current);
    previewQueue.current = previewQueue.current.then(async () => {
      const look = engine.current;
      const slot = previewSlot.current;
      if (!look || !slot) return;
      previewSlot.current = null;
      const item = look.worn[slot];
      await look.wear(slot, item?.[0] ?? null, item?.[1]);
    }).catch(() => setError('item')).finally(() => setPreviewing(false));
    await previewQueue.current;
  }

  function preview(slot: string, id: number, style = 0) {
    void restorePreview();
    if (!ready || pending.current) return;
    const current = worn[slot];
    if (current?.[0] === id || catalog?.items[id]?.styles[style]?.form ||
      (current && catalog?.items[current[0]]?.styles[current[1]]?.form)) return;
    previewTimer.current = setTimeout(() => {
      previewQueue.current = previewQueue.current.then(async () => {
        const look = engine.current;
        if (!look || pending.current) return;
        previewSlot.current = slot;
        setPreviewing(true);
        await look.viewer.wear(slot, `${assets}items/${id}/`, style);
      }).catch(() => { void restorePreview(); });
    }, 170);
  }

  async function show(id: string, outfit?: Worn | string, record = true) {
    if (pending.current) return;
    pending.current = true;
    if (id !== hero) {
      setCatalog(null);
    }
    setHero(id);
    setReady(false);
    setBusy(true);
    setProgress(undefined);
    setError(undefined);
    setAnimation('');
    try {
      await restorePreview();
      if (!engine.current) {
        const { HeroViewer, Loadout, parseLoadout } = await import('dota-loadout');
        if (!canvas.current) return;
        parseAddress.current = parseLoadout;
        const viewer = new HeroViewer(canvas.current, {
          assets, controls: true, wheel: false, framing: 'hero', pixelRatio: Math.min(devicePixelRatio, 1.5),
          onProgress: (loaded, total) => setProgress(total > 0 ? Math.min(100, Math.round(100 * loaded / total)) : undefined),
          onAnimation: setAnimation,
        });
        engine.current = new Loadout(viewer, { assets });
        void engine.current.gemColours().then(setPalette).catch(() => {});
      }
      const look = engine.current;
      await (typeof outfit === 'string' ? look.show(outfit) : look.show(id, outfit));
      if (look.catalog) {
        const pets = await look.couriers();
        const augmented = { ...look.catalog, slots: [...look.catalog.slots], items: { ...look.catalog.items } };
        for (const [name, text, entries] of [
          ['courier', { ru: 'Курьер', en: 'Courier' }, pets.couriers],
          ['ward', { ru: 'Вард', en: 'Ward' }, pets.wards],
        ] as const) {
          if (!entries.length) continue;
          augmented.slots.push({ name, text, items: entries.map(entry => entry.id) });
          for (const entry of entries) augmented.items[entry.id] = { ...entry, slot: name };
        }
        setCatalog(augmented);
      }
      look.viewer.paused = paused;
      sync(look, record);
      setReady(true);
      return true;
    } catch {
      setError('scene');
    } finally {
      pending.current = false;
      setBusy(false);
      setProgress(undefined);
    }
  }

  async function updateItem(apply: (look: Loadout) => void | Promise<void>, record = true) {
    const look = engine.current;
    if (!look || pending.current || !ready) return;
    pending.current = true;
    setBusy(true);
    setError(undefined);
    try {
      await restorePreview();
      await apply(look);
      sync(look, record);
      return true;
    } catch {
      setError('item');
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  async function stepHistory(delta: -1 | 1) {
    const h = timeline.current;
    const from = h.at;
    const index = from + delta;
    const next = h.entries[index];
    if (pending.current || !next) return;
    const targetHero = next.slice(1).split('/')[0];
    const parseLoadout = parseAddress.current;
    if (targetHero === hero && parseLoadout) {
      const target = parseLoadout(next);
      const previous = parseLoadout(h.entries[from]);
      const changed = [...new Set([...Object.keys(previous.worn), ...Object.keys(target.worn)])].filter(slot =>
        previous.worn[slot]?.[0] !== target.worn[slot]?.[0] || previous.worn[slot]?.[1] !== target.worn[slot]?.[1] ||
        previous.gems[slot] !== target.gems[slot] || previous.kinetic[slot] !== target.kinetic[slot] ||
        previous.unusual[slot] !== target.unusual[slot]);
      if (changed.length === 1) {
        const [slot] = changed;
        const item = target.worn[slot];
        h.at = index;
        if (!await updateItem(async look => {
          await look.wear(slot, item?.[0] ?? null, item?.[1]);
          if (!item || slot === 'courier' || slot === 'ward') return;
          if (previous.gems[slot] || target.gems[slot]) await look.gem(slot, target.gems[slot] ?? null);
          if (previous.kinetic[slot] || target.kinetic[slot]) look.kineticGem(slot, target.kinetic[slot] ?? null);
          if (previous.unusual[slot] || target.unusual[slot]) look.unusualEffect(slot, target.unusual[slot] ?? null);
        }, false)) h.at = from;
        return;
      }
    }
    h.at = index;
    if (!await show(targetHero, next, false)) h.at = from;
  }

  function togglePause() {
    if (!engine.current) return;
    engine.current.viewer.paused = !paused;
    setPaused(!paused);
  }

  return {
    canvas, roster, rosterError, retryRoster: () => { setRosterError(false); setRosterAttempt(n => n + 1); },
    hero, catalog, ready, busy, error, progress, worn, paused, animation, animations,
    show, cosmetics, palette, togglePause, address, historyPosition, stepHistory, preview, restorePreview, previewing,
    wear: (slot: string, id: number | null, style?: number) => updateItem(look => look.wear(slot, id, style)),
    gem: (slot: string, key: string | null) => updateItem(look => look.gem(slot, key)),
    unusual: (slot: string, id: number | null) => updateItem(look => look.unusualEffect(slot, id)),
    kinetic: (slot: string, id: number | null) => updateItem(look => look.kineticGem(slot, id)),
    play: (name: string) => { if (name) engine.current?.viewer.play(name); },
    rotate: (angle: number) => engine.current?.viewer.rotate(angle, { relative: true }),
    camera: (angle: number) => engine.current?.viewer.rotate(angle),
    zoom: (value: number) => engine.current?.viewer.zoom(value),
  };
}
