import { Button, Search, IconButton, ScrollArea, Tab, Tabs } from './ui/Controls';
import { HeroCard } from './ui/Cards';
import { SectionHeading } from "./ui/SectionHeading";
import { Panel, Skeleton } from './ui/Surfaces';
import { useState } from 'react';
import { CaretLeftIcon } from '@phosphor-icons/react/dist/csr/CaretLeft';
import { StarIcon } from '@phosphor-icons/react/dist/csr/Star';
import { heroPortrait } from './media/valveCatalog';
import { useLang } from './i18n';
import type { RosterHero } from './useForge';

const groups = [
  ['any', 'Все', 'All', ''],
  ['str', 'Сила', 'Strength', 'strength'],
  ['agi', 'Ловкость', 'Agility', 'agility'],
  ['int', 'Интеллект', 'Intelligence', 'intelligence'],
  ['all', 'Универсальные', 'Universal', 'universal'],
] as const;

export function Attribute({ id }: { id: string }) {
  const { t } = useLang();
  const group = groups.find(g => g[0] === id);
  if (!group || !group[3]) return null;
  const assetBase = import.meta.env.BASE_URL;
  const fallback = assetBase + 'icons/dota/hero_' + group[3] + '.png';
  return <img className="attribute" src={assetBase + 'dota-assets/attributes/' + group[3] + '.png'}
    alt={t({ru: group[1], en: group[2]})} onError={event => {
      if (event.currentTarget.getAttribute('src') !== fallback) event.currentTarget.src = fallback;
    }}/>;
}

export function Roster({ open, heroes, active, favorites, recent, busy, onChoose, onClose, retry }: {
  heroes: RosterHero[]; active: string; favorites: string[]; recent: string[];
  open: boolean; busy: boolean; onChoose(id: string): void; onClose(): void; retry?: () => void;
}) {
  const { t } = useLang();
  const [query, search] = useState('');
  const [filter, setFilter] = useState('any');
  const [scope, setScope] = useState('all');
  const matching = (scope === 'recent' ? recent.flatMap(id => heroes.find(h => h.id === id) ?? []) : heroes).filter(h =>
    (scope !== 'favorite' || favorites.includes(h.id)) && (filter === 'any' || h.attribute === filter)
    && (h.name.ru + ' ' + h.name.en + ' ' + h.id).toLowerCase().includes(query.trim().toLowerCase()));
  return <Panel inert={!open} data-open={open} className="df-pane df-roster" aria-label={t({ ru: 'Герои', en: 'Heroes' })}>
    <SectionHeading title={t({ru:'Герои',en:'Heroes'})} count={matching.length}
      action={<IconButton onClick={onClose} aria-label={t({ru:'Свернуть героев',en:'Collapse heroes'})}><CaretLeftIcon weight="bold"/></IconButton>}/>
    <div className="df-roster-controls">
      <Search value={query} onChange={e => search(e.target.value)} placeholder={t({ ru: 'Найти героя…', en: 'Find hero…' })} aria-label={t({ ru: 'Поиск героя', en: 'Search heroes' })} />
      <div className="df-attributes">{groups.map(([id, ru, en]) =>
        <button key={id} title={t({ ru, en })} aria-label={t({ ru, en })} aria-pressed={filter === id} onClick={() => setFilter(id)}>
          {id === 'any' ? t({ ru, en }) : <Attribute id={id} />}
        </button>)}</div>
      <Tabs aria-label={t({ru:'Список героев',en:'Hero list'})}>{[
        ['all', 'Все', 'All'], ['favorite', 'Избранное', 'Favorites'], ['recent', 'Недавние', 'Recent'],
      ].map(([id, ru, en]) => <Tab key={id} aria-pressed={scope === id} onClick={() => setScope(id)}>{t({ru,en})}</Tab>)}</Tabs>
    </div>
    <ScrollArea className="df-hero-list">
      {retry && <Button className="df-retry" onClick={retry}>{t({ ru: 'Повторить загрузку', en: 'Retry loading' })}</Button>}
      {!retry && matching.length === 0 && <p className="df-empty">{heroes.length ? t({ ru: 'Герои не найдены', en: 'No matching heroes' }) : t({ ru: 'Загрузка героев…', en: 'Loading heroes…' })}</p>}
      {!retry && !heroes.length && Array.from({length: 9}, (_, index) => <Skeleton key={index}/>)}
      {matching.map(h => <HeroCard key={h.id} title={t(h.name)} aria-pressed={h.id === active} disabled={busy} onClick={() => onChoose(h.id)}>
        <img src={heroPortrait(h.id)} alt="" loading="lazy" decoding="async" fetchPriority="low" />
        <span data-single={!t(h.name).includes(' ')}>{t(h.name)}</span>{favorites.includes(h.id) && <b aria-hidden="true"><StarIcon weight="fill" /></b>}
      </HeroCard>)}
    </ScrollArea>
  </Panel>;
}
