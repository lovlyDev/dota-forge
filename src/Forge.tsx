import { useEffect, useRef, useState } from 'react';
import { useLang } from './i18n';
import { useForge } from './useForge';
import { cachePortrait } from './media/portraits';
import { setPortrait } from './media/setPortrait';
import { GraphicsSettings, useGraphics } from './ui/GraphicsSettings';
import { Roster } from './Roster';
import { Armory } from './Armory';
import { ForgeTopBar, type ForgeTab } from './ForgeTopBar';
import { HeroStage } from './HeroStage';
import { LoadoutPrices } from './LoadoutPrices';
import { ForgeActions } from './ForgeActions';
import { SavedBuilds, SaveBuildDialog } from './SavedBuilds';
import { lastOutfit, newBuildId, sharedOutfit, useStored, type SavedBuild, type Collected } from './library';

export function Forge() {
  const { t } = useLang();
  const copy = (ru: string, en: string) => t({ ru, en });
  const graphics = useGraphics();
  const [tab, setTab] = useState<ForgeTab>(() => new URLSearchParams(location.search).get('tab') === 'prices' ? 'prices' : 'heroes');
  const f = useForge(graphics.bloom, graphics.quality, graphics.intensity, tab !== 'prices');
  const settings = useRef<HTMLDialogElement>(null);
  const [openedBuild, setOpenedBuild] = useState<string>();
  const [editing, setEditing] = useState<string>();
  const [libraryRevision, setLibraryRevision] = useState(0);
  const [favorites, setFavorites] = useStored<string[]>('favorites', []);
  const [recent, setRecent] = useStored<string[]>('recent', []);
  const [builds, setBuilds] = useStored<SavedBuild[]>('builds', [], true);
  const [collected, setCollected] = useStored<Collected[]>('collection', []);
  const [rosterEnabled, setRosterEnabled] = useStored<boolean>('rosterOpen', true);
  const [armoryEnabled, setArmoryEnabled] = useStored<boolean>('armoryOpen', true);
  const [compact, setCompact] = useState(() => matchMedia('(max-width: 999px)').matches);
  const [narrow, setNarrow] = useState(() => matchMedia('(max-width: 760px)').matches);
  const [overlay, setOverlay] = useState<'roster' | 'armory'>();
  const rosterOpen = compact ? overlay === 'roster' : rosterEnabled;
  const armoryOpen = narrow ? overlay === 'armory' : armoryEnabled;
  const [status, setStatus] = useState('');
  const [name, setName] = useState('');
  const saveDialog = useRef<HTMLDialogElement>(null);
  const initialized = useRef(false);
  const hero = f.roster.find(h => h.id === f.hero);

  useEffect(() => {
    if (initialized.current || !f.roster.length) return;
    initialized.current = true;
    const shared = location.hash ? sharedOutfit(location.hash) : lastOutfit();
    if (shared && f.roster.some(h => h.id === shared.hero)) void choose(shared.hero, shared.address, false);
    else void choose(f.hero, undefined, false);
  }, [f.roster]);

  useEffect(() => {
    const compactLayout = matchMedia('(max-width: 999px)');
    const narrowLayout = matchMedia('(max-width: 760px)');
    const resize = () => {
      setCompact(compactLayout.matches);
      setNarrow(narrowLayout.matches);
      setOverlay(undefined);
    };
    compactLayout.addEventListener('change', resize);
    narrowLayout.addEventListener('change', resize);
    return () => {
      compactLayout.removeEventListener('change', resize);
      narrowLayout.removeEventListener('change', resize);
    };
  }, []);

  async function choose(id: string, address?: string, closeOverlay = true) {
    setStatus('');
    if (closeOverlay && matchMedia('(max-width: 999px)').matches) setOverlay(undefined);
    if (await f.show(id, address)) setRecent([id, ...recent.filter(x => x !== id)].slice(0, 20));
  }

  function showRoster(open: boolean) {
    if (compact) setOverlay(open ? 'roster' : undefined);
    else setRosterEnabled(open);
  }

  function showArmory(open: boolean) {
    if (!open) void f.restorePreview();
    if (narrow) setOverlay(open ? 'armory' : undefined);
    else setArmoryEnabled(open);
  }

  function showTab(next: ForgeTab) {
    void f.restorePreview();
    const url = new URL(location.href);
    if (next === 'prices') url.searchParams.set('tab', 'prices');
    else if (url.searchParams.get('tab') === 'prices') url.searchParams.delete('tab');
    if (url.href !== location.href) history.replaceState(history.state, '', url);
    setTab(next);
    if (next === 'heroes') showRoster(true);
    else if (next !== 'prices') showArmory(true);
  }

  function randomize() {
    if (!f.catalog) return;
    const outfit = Object.fromEntries(f.catalog.slots.flatMap(slot => {
      if (slot.persona || ['persona_selector','hero_base','taunt','emblem','courier','ward'].includes(slot.name)) return [];
      const choices = slot.items.filter(id => {
        const item = f.catalog?.items[id];
        return item && !item.default && item.styles[0]?.available && !item.styles[0]?.actor;
      });
      return choices.length ? [[slot.name, choices[Math.floor(Math.random() * choices.length)]]] : [];
    }));
    if (Object.keys(outfit).length) void f.show(f.hero, outfit);
    else setStatus(copy('Для героя нет подходящих предметов', 'No compatible items for this hero'));
  }

  async function share() {
    try {
      await navigator.clipboard.writeText(location.href);
      setStatus(copy('Ссылка скопирована', 'Link copied'));
    } catch { setStatus(copy('Ссылка доступна в адресной строке', 'The link is in the address bar')); }
  }

  function toggleFavorite(id: string) {
    setFavorites(favorites.includes(id) ? favorites.filter(x => x !== id) : [...favorites, id]);
  }
  function toggleCollection(item: Collected) {
    const same = (x: Collected) => x.hero === item.hero && x.id === item.id;
    setCollected(collected.some(same) ? collected.filter(x => !same(x)) : [...collected, item]);
  }
  function locate(item: Collected) {
    if (item.hero === f.hero) { void f.wear(item.slot, item.id); return; }
    void choose(item.hero, '#' + item.hero + '/' + item.slot + '=' + item.id);
  }

  function saveBuilds(next: SavedBuild[]) {
    if (setBuilds(next)) return true;
    setStatus(copy('Не удалось записать сборку в хранилище браузера', 'Could not write the loadout to browser storage'));
    return false;
  }

  return <div className="df-shell" data-quality={graphics.quality} data-motion={graphics.motion} onDragStart={event => {
    if (event.target instanceof HTMLImageElement) event.preventDefault();
  }}>
    <GraphicsSettings settings={graphics} dialogRef={settings} />
    <ForgeTopBar onSettings={() => settings.current?.showModal()} tab={tab} onTab={showTab} />
    <main className="df-workspace" data-roster={rosterOpen} data-armory={armoryOpen} inert={tab === 'prices'}>
      <Roster open={rosterOpen} heroes={f.roster} active={f.hero} favorites={favorites} recent={recent} busy={f.busy}
        onChoose={id => { if (id !== f.hero) void choose(id); else if (compact) showRoster(false); }}
        onClose={() => showRoster(false)} retry={f.rosterError ? f.retryRoster : undefined} />
      <HeroStage f={f} hero={hero} rosterOpen={rosterOpen} armoryOpen={armoryOpen} favorite={favorites.includes(f.hero)} visible={tab !== 'prices'}
        onFavorite={() => toggleFavorite(f.hero)} onOpenRoster={() => showRoster(true)} onOpenArmory={() => showArmory(true)}
        onRetry={() => void f.retryScene()} setStatus={setStatus} />
      <Armory open={armoryOpen && tab !== 'builds'} inactive={tab === 'builds'} onClose={() => showArmory(false)} onArmory={() => setTab('heroes')}
        f={f} collection={tab === 'collection'} collected={collected} onCollect={toggleCollection} onLocate={locate} />
      {tab === 'builds'
        ? <SavedBuilds key={libraryRevision} open={armoryOpen} onClose={() => showArmory(false)} onArmory={()=>setTab('heroes')} builds={builds} heroes={f.roster} onChange={saveBuilds} onStatus={setStatus} onRename={build => { setEditing(build.id ?? build.address); setName(build.name); saveDialog.current?.showModal(); }} busy={f.busy} onOpen={(id, address, key) => { setOpenedBuild(key); setTab('heroes'); void choose(id, address); }}
           />
        : null}
    </main>
    {tab === 'prices' && <LoadoutPrices forge={f} hero={hero?.name} onBack={() => {
      showTab('heroes');
      showArmory(true);
    }} />}
    <ForgeActions f={f} status={status} onRandomize={randomize} onShare={() => void share()} onSave={() => {
      setEditing(undefined);
      setName((builds.find(b => b.address === f.address && (b.id ?? b.address) === openedBuild) ?? builds.find(b => b.address === f.address))?.name ?? (hero ? t(hero.name) : f.hero));
      saveDialog.current?.showModal();
    }} />
    <SaveBuildDialog dialogRef={saveDialog} name={name} setName={setName} renaming={!!editing} onSave={buildName => {
      const updated = new Date().toISOString();
      if (editing) {
        return saveBuilds(builds.map(build => (build.id ?? build.address) === editing ? {...build, name:buildName, updated} : build));
      }
      if (!f.address) return false;
      const previous = builds.find(b => b.address === f.address && (b.id ?? b.address) === openedBuild) ?? builds.find(b => b.address === f.address);
      const thumbnails = Object.values(f.worn).flatMap(wear => {
        if (!wear) return [];
        const icon = f.catalog?.items[wear[0]]?.styles.find(style => style.index === wear[1])?.icon;
        return icon ? [icon] : [];
      });
      const build = {id:previous?.id ?? newBuildId(), address:f.address,name:buildName,updated,thumbnails};
      if (!saveBuilds([build, ...builds.filter(b => b !== previous)])) return false;
      if (f.canvas.current && !f.previewing && tab !== 'prices') {
        void setPortrait(f.canvas.current,f.address).then(image => { if (image) return cachePortrait('builds',f.address,image); }).catch(()=>{});
      }
      setOpenedBuild(build.id);
      setLibraryRevision(revision => revision + 1);
      showTab('builds');
      setStatus(copy('Сборка сохранена', 'Loadout saved'));
      return true;
    }} />
  </div>;
}
