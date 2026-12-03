import { useState } from 'react';
import { ApertureIcon } from '@phosphor-icons/react/dist/csr/Aperture';
import { BarbellIcon } from '@phosphor-icons/react/dist/csr/Barbell';
import { BrainIcon } from '@phosphor-icons/react/dist/csr/Brain';
import { CaretLeftIcon } from '@phosphor-icons/react/dist/csr/CaretLeft';
import { FeatherIcon } from '@phosphor-icons/react/dist/csr/Feather';
import { StarIcon } from '@phosphor-icons/react/dist/csr/Star';
import { assets } from './useForge';
import { useLang } from './i18n';
import type { RosterHero } from './useForge';

const groups = [
  ['any', 'Все', 'All', ''],
  ['str', 'Сила', 'Strength', 'strength'],
  ['agi', 'Ловкость', 'Agility', 'agility'],
  ['int', 'Интеллект', 'Intelligence', 'intelligence'],
  ['all', 'Универсальные', 'Universal', 'universal'],
] as const;
const attributes = { str: BarbellIcon, agi: FeatherIcon, int: BrainIcon, all: ApertureIcon } as const;

export function Attribute({ id }: { id: string }) {
  const { t } = useLang();
  const group = groups.find(g => g[0] === id);
  if (!group || !group[3]) return null;
  const Glyph = attributes[id as keyof typeof attributes];
  if (!Glyph) return null;
  return <span className={'attribute attribute-' + id} aria-label={t({ ru: group[1], en: group[2] })} role="img"><Glyph weight="duotone" aria-hidden="true" /></span>;
}

export function Roster({ heroes, active, selected, favorites, recent, busy, onChoose, onFavorite, onClose, retry }: {
  heroes: RosterHero[]; active: string; selected?: RosterHero; favorites: string[]; recent: string[];
  busy: boolean; onChoose(id: string): void; onFavorite(id: string): void; onClose(): void; retry?: () => void;
}) {
  const { t } = useLang();
  const [query, search] = useState('');
  const [filter, setFilter] = useState('any');
  const [scope, setScope] = useState('all');
  const matching = (scope === 'recent' ? recent.flatMap(id => heroes.find(h => h.id === id) ?? []) : heroes).filter(h =>
    (scope !== 'favorite' || favorites.includes(h.id)) && (filter === 'any' || h.attribute === filter)
    && (h.name.ru + ' ' + h.name.en + ' ' + h.id).toLowerCase().includes(query.trim().toLowerCase()));
  return <aside className="df-pane df-roster" aria-label={t({ ru: 'Герои', en: 'Heroes' })}>
    <header className="df-pane-head"><h2>{t({ ru: 'Герои', en: 'Heroes' })} <small>{matching.length}</small></h2>
      <button className="df-icon" onClick={onClose} aria-label={t({ ru: 'Свернуть героев', en: 'Collapse heroes' })}><CaretLeftIcon weight="bold" aria-hidden="true" /></button></header>
    <div className="df-roster-controls">
      <input type="search" value={query} onChange={e => search(e.target.value)} placeholder={t({ ru: 'Найти героя…', en: 'Find hero…' })} aria-label={t({ ru: 'Поиск героя', en: 'Search heroes' })} />
      <div className="df-attributes">{groups.map(([id, ru, en]) =>
        <button key={id} title={t({ ru, en })} aria-label={t({ ru, en })} aria-pressed={filter === id} onClick={() => setFilter(id)}>
          {id === 'any' ? t({ ru, en }) : <Attribute id={id} />}
        </button>)}</div>
      <div className="df-switch">{[
        ['all', 'Все', 'All'], ['favorite', 'Избранное', 'Favorites'], ['recent', 'Недавние', 'Recent'],
      ].map(([id, ru, en]) => <button key={id} aria-pressed={scope === id} onClick={() => setScope(id)}>{t({ru,en})}</button>)}</div>
    </div>
    <div className="df-hero-list">
      {retry && <button className="df-empty" onClick={retry}>{t({ ru: 'Повторить загрузку', en: 'Retry loading' })}</button>}
      {!retry && matching.length === 0 && <p className="df-empty">{heroes.length ? t({ ru: 'Герои не найдены', en: 'No matching heroes' }) : t({ ru: 'Загрузка героев…', en: 'Loading heroes…' })}</p>}
      {matching.map(h => <button className="df-portrait" key={h.id} aria-pressed={h.id === active} disabled={busy} onClick={() => onChoose(h.id)}>
        <img src={assets + 'heroes/' + h.id + '/card.webp'} alt="" loading="lazy" decoding="async" />
        <span>{t(h.name)}</span>{favorites.includes(h.id) && <b aria-hidden="true"><StarIcon weight="fill" /></b>}
      </button>)}
    </div>
    {selected && <button className="df-favorite" aria-pressed={favorites.includes(active)} onClick={() => onFavorite(active)}>
      <StarIcon weight={favorites.includes(active) ? 'fill' : 'regular'} aria-hidden="true" />{t(selected.name)}
    </button>}
  </aside>;
}
