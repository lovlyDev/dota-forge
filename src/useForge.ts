import { useEffect, useRef, useState } from 'react';
import type { Catalog, HeroViewer, Loadout, Worn } from 'dota-loadout';

export const assets = 'https://loadout.nyan.cafe/';
export type RosterHero = Awaited<ReturnType<Loadout['heroes']>>[number] & { roles?: string[] };
type Screen = { id: number; name: { ru: string; en: string } };

async function getJson<T>(path: string, signal?: AbortSignal): Promise<T> {
  const response = await fetch(new URL(path, assets), { signal });
  if (!response.ok) throw new Error(`Loadout: ${response.status}`);
  return response.json();
}

export function useForge() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const engine = useRef<Loadout | null>(null);
  const pending = useRef(false);
  const [roster, setRoster] = useState<RosterHero[]>([]);
  const [rosterAttempt, setRosterAttempt] = useState(0);
  const [rosterError, setRosterError] = useState(false);
  const [hero, setHero] = useState('juggernaut');
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [screens, setScreens] = useState<Screen[]>([]);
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

  useEffect(() => {
    const request = new AbortController();
    getJson<{ screens: Screen[] }>(`heroes/${hero}/screens.json`, request.signal)
      .then(result => { if (!request.signal.aborted) setScreens(result.screens); })
      .catch(() => {});
    return () => request.abort();
  }, [hero]);

  useEffect(() => () => { engine.current?.viewer.dispose(); engine.current = null; }, []);

  function sync(look: Loadout) {
    setWorn({ ...look.worn });
    setCosmetics({ gems: { ...look.gems }, unusual: { ...look.unusual }, kinetic: { ...look.kinetic }, kinetics: [...look.kinetics] });
    setAnimations([...look.viewer.animations]);
    history.replaceState(null, '', look.address);
  }

  async function show(id: string, outfit?: Worn | string) {
    if (pending.current) return;
    pending.current = true;
    if (id !== hero) {
      setScreens([]);
      setCatalog(null);
    }
    setHero(id);
    setReady(false);
    setBusy(true);
    setProgress(undefined);
    setError(undefined);
    setAnimation('');
    try {
      if (!engine.current) {
        const { HeroViewer, Loadout } = await import('dota-loadout');
        if (!canvas.current) return;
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
      sync(look);
      setReady(true);
    } catch {
      setError('scene');
    } finally {
      pending.current = false;
      setBusy(false);
      setProgress(undefined);
    }
  }

  async function updateItem(apply: (look: Loadout) => void | Promise<void>) {
    const look = engine.current;
    if (!look || pending.current || !ready) return;
    pending.current = true;
    setBusy(true);
    setError(undefined);
    try {
      await apply(look);
      sync(look);
    } catch {
      setError('item');
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  function togglePause() {
    if (!engine.current) return;
    engine.current.viewer.paused = !paused;
    setPaused(!paused);
  }

  return {
    canvas, roster, rosterError, retryRoster: () => { setRosterError(false); setRosterAttempt(n => n + 1); },
    hero, catalog, screens, ready, busy, error, progress, worn, paused, animation, animations,
    show, cosmetics, palette, togglePause,
    wear: (slot: string, id: number | null, style?: number) => updateItem(look => look.wear(slot, id, style)),
    gem: (slot: string, key: string | null) => updateItem(look => look.gem(slot, key)),
    unusual: (slot: string, id: number | null) => updateItem(look => look.unusualEffect(slot, id)),
    kinetic: (slot: string, id: number | null) => updateItem(look => look.kineticGem(slot, id)),
    play: (name: string) => { if (name) engine.current?.viewer.play(name); },
    rotate: (angle: number) => engine.current?.viewer.rotate(angle, { relative: true }),
    zoom: (value: number) => engine.current?.viewer.zoom(value),
  };
}
