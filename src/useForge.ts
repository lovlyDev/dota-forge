import { useEffect, useRef, useState } from 'react';
import type { HeroViewer, Loadout, Worn } from '../vendor/dota-loadout/src/index.js';
import { forgeCatalog, loadoutUrl, type Catalog } from './media/forgeCatalog';
import { valveRoster, type RosterHero } from './media/valveCatalog';
import { parseForgeOutfit, rememberOutfit } from './library';

export type { RosterHero } from './media/valveCatalog';
const pixelRatioLimits = {Performance: .9, Standard: 1.5, Cinematic: 2};
type Pets = Awaited<ReturnType<Loadout['couriers']>>;
const sceneTimeout = 25_000;

async function waitForScene<T>(operation: Promise<T>, look: Loadout) {
  let deadline: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([operation, new Promise<never>((_, reject) => {
      deadline = setTimeout(() => {
        look.cancelLoad();
        reject(new DOMException('The scene timed out', 'TimeoutError'));
      }, sceneTimeout);
    })]);
  } finally { clearTimeout(deadline); }
}

export function useForge(bloom = .22, quality: keyof typeof pixelRatioLimits = 'Standard', studioFill = .7, sceneVisible = true) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const sceneInteraction = useRef<HTMLDivElement>(null);
  const engine = useRef<Loadout | null>(null);
  const pets = useRef<Pets | null>(null);
  const petsRequest = useRef<Promise<Pets> | null>(null);
  const renderScene = useRef(sceneVisible);
  const alive = useRef(true);
  const graphics = useRef({bloom, quality, studioFill, studio: true, pedestal: false});
  const pending = useRef(false);
  const applyingWear = useRef(false);
  const queuedWear = useRef(new Map<string, {id: number | null; style: number}>());
  const previewTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const previewQueue = useRef(Promise.resolve());
  const previewSlot = useRef<string | null>(null);
  const previewVersion = useRef(0);
  const sceneAttempt = useRef<{ id: string; outfit?: Worn | string; record: boolean } | undefined>(undefined);
  const timeline = useRef({entries: [] as string[], at: -1});
  const [roster, setRoster] = useState<RosterHero[]>([]);
  const [rosterError, setRosterError] = useState(false);
  const [rosterAttempt, setRosterAttempt] = useState(0);
  const [hero, setHero] = useState('juggernaut');
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [historyPosition, setHistoryPosition] = useState({undo: false, redo: false});
  const [worn, setWorn] = useState<Loadout['worn']>({});
  const [activeWorn, setActiveWorn] = useState<Loadout['worn']>({});
  const [address, setAddress] = useState('');
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [previewing, setPreviewing] = useState(false);
  const [paused, setPaused] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [animation, setAnimation] = useState('');
  const [animations, setAnimations] = useState<HeroViewer['animations']>([]);
  const [zoomLevel, setZoomLevel] = useState(1);
  const [error, setError] = useState<'scene' | 'item'>();
  const [sceneTimedOut, setSceneTimedOut] = useState(false);
  const [limitedOutfit, setLimitedOutfit] = useState(false);

  useEffect(() => {
    Object.assign(graphics.current, {bloom, quality, studioFill});
    const viewer = engine.current?.viewer;
    viewer?.setBloomStrength(bloom);
    viewer?.setPixelRatioLimit(pixelRatioLimits[quality]);
    viewer?.setStudioLighting(graphics.current.studio, studioFill);
  }, [bloom, quality, studioFill]);

  useEffect(() => {
    renderScene.current = sceneVisible;
    if (engine.current) engine.current.viewer.renderEnabled = sceneVisible && ready;
  }, [sceneVisible, ready]);

  useEffect(() => {
    const request = new AbortController();
    valveRoster(request.signal).then(result => {
      if (!request.signal.aborted) setRoster(result.heroes);
    }).catch(() => { if (!request.signal.aborted) setRosterError(true); });
    return () => request.abort();
  }, [rosterAttempt]);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      clearTimeout(previewTimer.current);
      previewVersion.current++;
      engine.current?.viewer.dispose();
      engine.current = null;
    };
  }, []);

  function sync(look: Loadout, record = true) {
    const next = look.address;
    setWorn({...look.worn});
    setActiveWorn(Object.fromEntries(Object.entries(look.worn).filter(([slot, item]) => item && look.applies(slot))));
    setAnimations([...look.viewer.animations]);
    setAddress(next);
    history.replaceState(null, '', next);
    rememberOutfit(next);
    const h = timeline.current;
    if (record && h.entries[h.at] !== next) {
      h.entries = [...h.entries.slice(0, h.at + 1), next].slice(-60);
      h.at = h.entries.length - 1;
    }
    setHistoryPosition({undo: h.at > 0, redo: h.at < h.entries.length - 1});
  }

  function restorePreview() {
    clearTimeout(previewTimer.current);
    previewVersion.current++;
    previewQueue.current = previewQueue.current.then(async () => {
      const slot = previewSlot.current;
      const look = engine.current;
      if (!slot || !look) return;
      previewSlot.current = null;
      const item = look.worn[slot];
      await waitForScene(look.wear(slot, item?.[0] ?? null, item?.[1]), look);
    }).catch(() => setError('item')).finally(() => setPreviewing(false));
    return previewQueue.current;
  }

  function preview(slot: string, id: number, style = 0) {
    void restorePreview();
    if (!ready || pending.current || !catalog?.items[id]?.styles[style]) return;
    const item = worn[slot];
    if (item?.[0] === id || catalog.items[id].styles[style].actor ||
      (item && catalog.items[item[0]]?.styles[item[1]]?.actor)) return;
    const version = previewVersion.current;
    previewTimer.current = setTimeout(() => {
      previewQueue.current = previewQueue.current.then(async () => {
        const look = engine.current;
        if (!look || pending.current || version !== previewVersion.current) return;
        previewSlot.current = slot;
        await waitForScene(look.viewer.wear(slot, id, style), look);
        if (version === previewVersion.current) setPreviewing(true);
      }).catch(() => { void restorePreview(); });
    }, 170);
  }

  async function show(id: string, outfit?: Worn | string, record = true) {
    if (pending.current) return false;
    pending.current = true;
    sceneAttempt.current = { id, outfit, record };
    setHero(id);
    setBusy(true);
    setReady(false);
    setError(undefined);
    setSceneTimedOut(false);
    setLimitedOutfit(false);
    setAnimation('');
    try {
      await restorePreview();
      if (!engine.current) {
        const {HeroViewer, Loadout} = await import('../vendor/dota-loadout/src/index.js');
        if (!canvas.current || !alive.current) return false;
        const settings = graphics.current;
        const assets = loadoutUrl('');
        const viewer = new HeroViewer(canvas.current, {
          assets, controls: true, interactionElement: sceneInteraction.current ?? canvas.current, wheel: 'zoom', framing: 'hero', maxZoom: 2.4,
          pixelRatio: Math.min(devicePixelRatio, pixelRatioLimits[settings.quality]), bloom: settings.bloom,
          onAnimation: setAnimation, onZoom: setZoomLevel,
        });
        viewer.setStudioLighting(settings.studio, settings.studioFill);
        viewer.setPedestalVisible(settings.pedestal);
        viewer.renderEnabled = false;
        engine.current = new Loadout(viewer, {assets});
      }
      const look = engine.current;
      const request = petsRequest.current ??= look.couriers().then(data => {
        pets.current = data;
        return data;
      });
      const old = typeof outfit === 'string' ? parseForgeOutfit(outfit) : undefined;
      await waitForScene(old ? look.show(id, old.worn, old) : look.show(id, typeof outfit === 'string' ? undefined : outfit), look);
      if (!alive.current || engine.current !== look || !look.catalog) return false;
      const source = look.catalog;
      if (!pets.current && (look.worn.courier || look.worn.ward)) await request;
      if (!alive.current || engine.current !== look) return false;
      setCatalog(forgeCatalog(source, pets.current ?? undefined));
      if (!pets.current) void request.then(data => {
        if (alive.current && engine.current === look && look.catalog === source) setCatalog(forgeCatalog(source, data));
      });
      setLimitedOutfit(!!old && Object.values(old.worn).some(([item]) => item > 0 && !Object.values(look.worn).some(wear => wear?.[0] === item)));
      look.viewer.paused = paused;
      look.viewer.renderEnabled = renderScene.current;
      sync(look, record);
      setReady(true);
      return true;
    } catch (reason) {
      console.warn('Dota Forge could not load ' + id, reason);
      setSceneTimedOut(reason instanceof DOMException && reason.name === 'TimeoutError');
      setError('scene');
      return false;
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  async function wear(slot: string, id: number | null, style = 0) {
    if (!ready || !engine.current || (pending.current && !applyingWear.current)) return;
    queuedWear.current.set(slot, {id, style});
    if (applyingWear.current) return;
    applyingWear.current = true;
    pending.current = true;
    setBusy(true);
    setError(undefined);
    let before = '';
    try {
      while (queuedWear.current.size) {
        const [name, choice] = queuedWear.current.entries().next().value!;
        queuedWear.current.delete(name);
        const look = engine.current;
        if (!look) break;
        await restorePreview();
        before = look.address;
        await waitForScene(look.wear(name, choice.id, choice.style), look);
        if (name === 'taunt' && choice.id !== null) {
          const clip = look.viewer.animations.find(value => /taunt/i.test(value.activity) || /^taunt/i.test(value.name));
          if (clip) look.viewer.play(clip.name);
        }
        sync(look);
      }
    } catch (reason) {
      const active = engine.current;
      if (before && active) {
        await waitForScene(active.show(before), active).then(() => sync(active, false)).catch(() => {});
      }
      console.warn('Dota Forge could not equip item', reason);
      setError('item');
    } finally {
      queuedWear.current.clear();
      applyingWear.current = false;
      pending.current = false;
      setBusy(false);
    }
  }

  async function stepHistory(delta: -1 | 1) {
    const h = timeline.current;
    const source = h.at;
    const index = source + delta;
    const value = h.entries[index];
    const target = value && parseForgeOutfit(value);
    if (pending.current || !target) return;
    h.at = index;
    if (!await show(target.hero, value, false)) h.at = source;
  }

  return {
    canvas, sceneInteraction, roster, rosterError, retryRoster: () => {setRosterError(false); setRosterAttempt(n => n + 1);},
    hero, catalog, ready, busy, error, sceneTimedOut, limitedOutfit, worn, activeWorn, paused, animation, animations,
    retryScene: () => { const attempt = sceneAttempt.current; return attempt && show(attempt.id, attempt.outfit, attempt.record); },
    show, address, historyPosition, stepHistory, preview, restorePreview, previewing,
    wear, acceptingWear: !busy || applyingWear.current,
    subscribeFrame: (draw: (canvas: HTMLCanvasElement) => void) => {
      const viewer = engine.current?.viewer;
      if (!viewer) return;
      viewer.onFrame = draw;
      return () => { if (viewer.onFrame === draw) viewer.onFrame = undefined; };
    },
    togglePause: () => {
      if (!engine.current) return;
      engine.current.viewer.paused = !paused;
      setPaused(!paused);
    },
    play: (name: string) => { if (name) engine.current?.viewer.play(name); },
    rotate: (angle: number) => engine.current?.viewer.rotate(angle, {relative: true}),
    camera: (angle: number) => engine.current?.viewer.rotate(angle),
    zoomLevel,
    zoom: (value: number) => engine.current?.viewer.zoom(value),
    studioLighting: (enabled: boolean) => {
      graphics.current.studio = enabled;
      engine.current?.viewer.setStudioLighting(enabled, graphics.current.studioFill);
    },
    showPedestal: (visible: boolean) => {
      graphics.current.pedestal = visible;
      engine.current?.viewer.setPedestalVisible(visible);
    },
  };
}
