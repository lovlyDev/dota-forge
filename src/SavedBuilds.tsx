import { EmptyState } from './ui/EmptyState';
import { SectionHeading } from './ui/SectionHeading';
import { usePortraits } from './media/portraits';
import { Dialog, Popover } from './ui/Surfaces';
import { Button, IconButton, Input, Search, ScrollArea } from './ui/Controls';
import { ForgeSelect } from './ForgeSelect';
import { CaretRightIcon } from '@phosphor-icons/react/dist/csr/CaretRight';
import { DotsThreeIcon } from '@phosphor-icons/react/dist/csr/DotsThree';
import { useState, type RefObject } from 'react';
import { useLang } from './i18n';
import { heroPortrait } from './media/valveCatalog';
import { itemThumbnail } from './media/forgeCatalog';
import { newBuildId, sharedOutfit, type SavedBuild } from './library';

import type { RosterHero } from './useForge';

function localBuildImage(value?: string) {
  if (!value) return;
  if (/^data:image\/(?:png|webp|jpeg);base64,/i.test(value)) return value;
  try {
    const url = new URL(value, document.baseURI);
    if (url.origin === location.origin && /^https?:$/.test(url.protocol)) return url.href;
    const previous = url.pathname.match(/\/items\/(\d+)\/[^/]+$/);
    if (previous) return itemThumbnail(Number(previous[1]));
  } catch {
    return undefined;
  }
}

export function SavedBuilds({ open, onClose, builds, heroes, busy, onOpen, onChange, onRename, onStatus, onArmory }: {
  open: boolean; onClose(): void;
  builds: SavedBuild[]; heroes: RosterHero[]; busy: boolean;
  onOpen(hero: string,address: string,key: string): void; onChange(builds: SavedBuild[]): void;
  onArmory(): void; onRename(build: SavedBuild): void; onStatus(message: string): void;
}) {
  const { t, lang } = useLang();
  const [portraits] = usePortraits('builds');
  const copy = (ru: string, en: string) => t({ ru, en });
  const [query, setQuery] = useState('');
  const [heroFilter, setHeroFilter] = useState('');
  const availableHeroes = new Set(builds.map(build => sharedOutfit(build.address)?.hero).filter(Boolean));
  const visible = builds.flatMap(build => {
    const saved = sharedOutfit(build.address);
    if (!saved || (heroFilter && saved.hero !== heroFilter)) return [];
    const hero = heroes.find(candidate => candidate.id === saved.hero);
    const searchable = [build.name, saved.hero, hero?.name.ru, hero?.name.en].join(' ').toLocaleLowerCase(lang);
    return searchable.includes(query.trim().toLocaleLowerCase(lang)) ? [{build, saved, hero}] : [];
  });
  function exportFile(build: SavedBuild) {
    const file = new Blob([JSON.stringify({name:build.name,address:build.address,updated:build.updated},null,2)], {type:'application/json'});
    const url = URL.createObjectURL(file);
    const link = document.createElement('a');
    link.href = url; link.download = build.name + '.json'; link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  async function share(build: SavedBuild) {
    const url = new URL(location.href);
    url.hash = build.address;
    try { await navigator.clipboard.writeText(url.href); onStatus(copy('Ссылка скопирована','Link copied')); }
    catch { onStatus(url.href); }
  }
  return <aside className="df-pane df-armory df-library" inert={!open} data-open={open} aria-label={copy('Мои сборки','My builds')}>
    <SectionHeading title={copy('Мои сборки','My builds')} count={visible.length}
      action={<IconButton onClick={onClose} aria-label={copy('Свернуть правую панель', 'Collapse right panel')}><CaretRightIcon aria-hidden="true"/></IconButton>}/>
    {!!builds.length && <div className="df-library-filters">
      <Search value={query} onChange={event => setQuery(event.target.value)} aria-label={copy('Поиск сборок', 'Search builds')} placeholder={copy('Поиск сборок…', 'Search builds…')}/>
      <ForgeSelect aria-label={copy('Фильтр по герою', 'Filter by hero')} value={heroFilter} onChange={event => setHeroFilter(event.target.value)}>
        <option value="">{copy('Все герои', 'All heroes')}</option>
        {[...availableHeroes].map(id => {
          const hero = heroes.find(candidate => candidate.id === id);
          return <option key={id} value={id}>{hero ? t(hero.name) : id}</option>;
        })}
      </ForgeSelect>
    </div>}
    <ScrollArea className="df-builds">
      {!builds.length && <EmptyState kind="builds" onAction={onArmory}/>}
      {!!builds.length && !visible.length && <p className="df-empty">{copy('Сборки не найдены', 'No matching builds')}</p>}
      {visible.map(({build, saved, hero}) => {
        const count = saved.address.split('/')[1]?.split(',').filter(Boolean).length ?? 0;
        return <article className="p-build-card" key={build.id ?? build.address}>
          <button className="p-build-cover" disabled={busy} onClick={() => onOpen(saved.hero,saved.address,build.id ?? build.address)} title={copy('Открыть','Open')}>
            <img loading="lazy" src={localBuildImage(portraits[build.address] ?? build.portrait) ?? heroPortrait(saved.hero)} alt=""/>
            <span><small>{hero ? t(hero.name) : saved.hero}</small><strong>{build.name}</strong></span>
          </button>
          <div className="p-build-details"><span>{copy('Предметов','Items')} · {count}</span>
            {build.updated && <time dateTime={build.updated}>{new Date(build.updated).toLocaleDateString(lang)}</time>}
            <Popover label={copy('Действия со сборкой', 'Loadout actions') + ' · ' + build.name} icon={<DotsThreeIcon weight="bold" aria-hidden="true"/>}>
              <Button onClick={event => { event.currentTarget.closest<HTMLElement>('[popover]')?.hidePopover(); onRename(build); }}>{copy('Переименовать','Rename')}</Button>
              <Button onClick={event => { event.currentTarget.closest<HTMLElement>('[popover]')?.hidePopover(); onChange([{...build,id:newBuildId(),name:build.name+copy(' (копия)',' (copy)'),updated:new Date().toISOString()},...builds]); }}>{copy('Дублировать','Duplicate')}</Button>
              <Button onClick={event => { event.currentTarget.closest<HTMLElement>('[popover]')?.hidePopover(); void share(build); }}>{copy('Поделиться','Share')}</Button>
              <Button onClick={event => { event.currentTarget.closest<HTMLElement>('[popover]')?.hidePopover(); exportFile(build); }}>{copy('Экспорт','Export')}</Button>
              <Button className="df-danger" onClick={() => { onChange(builds.filter(candidate => candidate !== build)); if (heroFilter && visible.length === 1) setHeroFilter(''); }}>{copy('Удалить','Delete')}</Button>
            </Popover>
          </div>
          {!!build.thumbnails?.length && <div className="p-build-items">{build.thumbnails.map(localBuildImage).filter(Boolean).map((url,i)=><img src={url} key={i} alt="" loading="lazy"/>)}</div>}
        </article>;
      })}
    </ScrollArea>
  </aside>;
}

export function SaveBuildDialog({ dialogRef, name, setName, onSave, renaming }: { renaming?: boolean; dialogRef: RefObject<HTMLDialogElement | null>; name: string; setName(name: string): void; onSave(name: string): boolean }) {
  const { t } = useLang();
  const copy = (ru: string, en: string) => t({ ru, en });
  const [saveFailed, setSaveFailed] = useState(false);
  return (
    <Dialog ref={dialogRef} aria-labelledby="build-dialog-title" onClose={() => setSaveFailed(false)}>
      <form method="dialog" onSubmit={event => {
        if (!name.trim()) { event.preventDefault(); return; }
        if (!onSave(name.trim())) {
          setSaveFailed(true);
          event.preventDefault();
        }
      }}>
        <h2 id="build-dialog-title">{renaming ? copy('Переименовать сборку','Rename loadout') : copy('Сохранить сборку', 'Save loadout')}</h2>
        <Input aria-label={copy('Название сборки', 'Loadout name')} value={name} onChange={e => setName(e.target.value)} required maxLength={70} />
        {saveFailed && <p role="alert">{copy('Браузер не смог сохранить сборку. Проверьте доступ к хранилищу сайта.', 'The browser could not save the loadout. Check site storage permissions.')}</p>}
        <div className="df-dialog-actions"><Button onClick={() => dialogRef.current?.close()}>{copy('Отмена', 'Cancel')}</Button>
          <Button type="submit" className="df-primary" disabled={!name.trim()}>{copy('Сохранить', 'Save')}</Button></div>
      </form>
    </Dialog>
  );
}
