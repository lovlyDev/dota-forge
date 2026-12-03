import { useEffect, useRef, useState } from 'react';
import { useLang } from './i18n';
import { useForge } from './useForge';
import { Roster } from './Roster';
import { Armory } from './Armory';
import { ForgeTopBar, type ForgeTab } from './ForgeTopBar';
import { HeroStage } from './HeroStage';
import { ForgeActions } from './ForgeActions';
import { SavedBuilds, SaveBuildDialog } from './SavedBuilds';
import { sharedOutfit, useStored, type SavedBuild, type Collected } from './library';

export function Forge() {
  const { t } = useLang();
  const copy = (ru: string, en: string) => t({ ru, en });
  const f = useForge();
  const [favorites, setFavorites] = useStored<string[]>('favorites', []);
  const [recent, setRecent] = useStored<string[]>('recent', []);
  const [builds, setBuilds] = useStored<SavedBuild[]>('builds', []);
  const [collected, setCollected] = useStored<Collected[]>('collection', []);
  const [tab, setTab] = useState<ForgeTab>('heroes');
  const [rosterOpen, setRosterOpen] = useState(() => matchMedia('(min-width: 1000px)').matches);
  const [status, setStatus] = useState('');
  const [name, setName] = useState('');
  const saveDialog = useRef<HTMLDialogElement>(null);
  const initialized = useRef(false);
  const hero = f.roster.find(h => h.id === f.hero);

  useEffect(() => {
    if (initialized.current || !f.roster.length) return;
    initialized.current = true;
    const shared = sharedOutfit(location.hash);
    if (shared && f.roster.some(h => h.id === shared.hero)) void choose(shared.hero, shared.address);
    else void choose(f.hero);
  }, [f.roster]);

  async function choose(id: string, address?: string) {
    setStatus('');
    if (matchMedia('(max-width: 999px)').matches) setRosterOpen(false);
    if (await f.show(id, address)) setRecent([id, ...recent.filter(x => x !== id)].slice(0, 20));
  }

  function randomize() {
    if (!f.catalog) return;
    const outfit = Object.fromEntries(f.catalog.slots.flatMap(slot => {
      if (slot.persona || ['persona_selector','hero_base','taunt','emblem','courier','ward'].includes(slot.name)) return [];
      const choices = slot.items.filter(id => {
        const item = f.catalog?.items[id];
        return item && !item.default && !item.styles[0]?.form;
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

  return <div className="df-shell">
    <ForgeTopBar tab={tab} onTab={next => {
      void f.restorePreview();
      setTab(next);
      if (next === 'heroes') setRosterOpen(true);
    }} />
    <main className={'df-workspace' + (rosterOpen ? '' : ' df-workspace-wide')}>
      {rosterOpen && <Roster heroes={f.roster} active={f.hero} selected={hero} favorites={favorites} recent={recent} busy={f.busy}
        onChoose={id => { if (id !== f.hero) void choose(id); else if (innerWidth < 1000) setRosterOpen(false); }}
        onFavorite={toggleFavorite} onClose={() => setRosterOpen(false)} retry={f.rosterError ? f.retryRoster : undefined} />}
      <HeroStage f={f} hero={hero} rosterOpen={rosterOpen} favorite={favorites.includes(f.hero)}
        onFavorite={() => toggleFavorite(f.hero)} onOpenRoster={() => setRosterOpen(true)} onRetry={address => void choose(f.hero, address)} setStatus={setStatus} />
      {tab === 'builds'
        ? <SavedBuilds builds={builds} busy={f.busy} onOpen={(id, address) => { setTab('heroes'); void choose(id, address); }}
          onDelete={address => setBuilds(builds.filter(build => build.address !== address))} />
        : <Armory f={f} collection={tab === 'collection'} collected={collected} onCollect={toggleCollection} onLocate={locate} />}
    </main>
    <ForgeActions f={f} status={status} onRandomize={randomize} onShare={() => void share()} onSave={() => {
      setName(builds.find(build => build.address === f.address)?.name ?? (hero ? t(hero.name) : f.hero));
      saveDialog.current?.showModal();
    }} />
    <SaveBuildDialog dialogRef={saveDialog} name={name} setName={setName} onSave={buildName => {
      if (!f.address) return;
      setBuilds([{ address: f.address, name: buildName }, ...builds.filter(build => build.address !== f.address)]);
      setStatus(copy('Сборка сохранена', 'Loadout saved'));
    }} />
  </div>;
}
