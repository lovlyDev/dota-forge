import { ForgeSelect } from './ForgeSelect';
import { CheckIcon } from '@phosphor-icons/react/dist/csr/Check';
import { CrownIcon } from '@phosphor-icons/react/dist/csr/Crown';
import { EyeIcon } from '@phosphor-icons/react/dist/csr/Eye';
import { FlagBannerIcon } from '@phosphor-icons/react/dist/csr/FlagBanner';
import { HandGrabbingIcon } from '@phosphor-icons/react/dist/csr/HandGrabbing';
import { HorseIcon } from '@phosphor-icons/react/dist/csr/Horse';
import { MaskHappyIcon } from '@phosphor-icons/react/dist/csr/MaskHappy';
import { PawPrintIcon } from '@phosphor-icons/react/dist/csr/PawPrint';
import { PersonSimpleIcon } from '@phosphor-icons/react/dist/csr/PersonSimple';
import { ShieldIcon } from '@phosphor-icons/react/dist/csr/Shield';
import { SparkleIcon } from '@phosphor-icons/react/dist/csr/Sparkle';
import { StackIcon } from '@phosphor-icons/react/dist/csr/Stack';
import { SwordIcon } from '@phosphor-icons/react/dist/csr/Sword';
import { TShirtIcon } from '@phosphor-icons/react/dist/csr/TShirt';
import { useEffect, useRef, useState } from 'react';
import { useLang } from './i18n';
import { assets, useForge } from './useForge';
import type { Collected } from './library';

type ForgeState = ReturnType<typeof useForge>;
type Card = { key: string; name: string; icon?: string; iconId?: number; rarity?: string; equipped: boolean; action(): void; preview?(): void; collect?: Collected; pieceCount?: number; pictures?: string[] };
const pageSize = 84;
const iconPath = (id: number, icon: string) => assets + 'items/' + id + '/' + icon;
const slotIcons = {
  weapon: SwordIcon, head: CrownIcon, arms: HandGrabbingIcon, armor: ShieldIcon, back: TShirtIcon,
  legs: PersonSimpleIcon, taunt: MaskHappyIcon, summon: PawPrintIcon, hero_base: PersonSimpleIcon,
  persona_selector: MaskHappyIcon, emblem: FlagBannerIcon, courier: HorseIcon, ward: EyeIcon,
} as const;

function SlotGlyph({ slot }: { slot: string }) {
  const base = slot.replace(/_persona_\d+$/, '');
  const Glyph = slotIcons[base as keyof typeof slotIcons] ?? SparkleIcon;
  return <Glyph weight="duotone" aria-hidden="true" />;
}

export function Armory({ f, collection, collected, onCollect, onLocate }: {
  f: ForgeState; collection: boolean; collected: Collected[]; onCollect(item: Collected): void; onLocate(item: Collected): void;
}) {
  const { t } = useLang();
  const copy = (ru: string, en: string) => t({ ru, en });
  const [tab, setTab] = useState<'items' | 'sets'>('items');
  const [slotKey, setSlot] = useState('');
  const [query, search] = useState('');
  const [rarity, setRarity] = useState('');
  const [page, setPage] = useState(1);
  const [tooltip, setTooltip] = useState<{ card: Card; x: number; y: number }>();
  const [menu, setMenu] = useState<{ card: Card; x: number; y: number }>();
  const menuRef = useRef<HTMLDivElement>(null);
  const persona = Object.values(f.worn).flatMap(wear => {
    if (!wear) return [];
    const form = f.catalog?.items[wear[0]]?.styles[wear[1]]?.form;
    return form?.match(/^persona(\d+)$/)?.[1] ?? [];
  })[0];
  const slots = (f.catalog?.slots ?? []).filter(slot => slot.persona
    ? String(slot.persona) === persona
    : !persona || ['persona_selector', 'courier', 'ward'].includes(slot.name));
  const slot = slots.find(s => s.name === slotKey) ?? slots[0];
  const equipped = slot && f.worn[slot.name];
  const selected = equipped && f.catalog?.items[equipped[0]];
  const isCollected = (item: Collected) => collected.some(x => x.hero === item.hero && x.id === item.id);
  const match = (name: string) => name.toLowerCase().includes(query.trim().toLowerCase());

  useEffect(() => { setSlot(''); setTooltip(undefined); setPage(1); }, [f.hero]);
  useEffect(() => { search(''); setRarity(''); setPage(1); setTooltip(undefined); }, [collection]);
  useEffect(() => { if (menu) menuRef.current?.querySelector('button')?.focus(); }, [menu]);

  function equipSet(ids: number[]) {
    const outfit = Object.fromEntries(ids.flatMap(id => {
      const item = f.catalog?.items[id];
      return item && !item.default ? [[item.slot, id]] : [];
    }));
    void f.show(f.hero, outfit);
  }

  const cards: Card[] = collection ? collected.filter(item => match(item.name)).map(item => ({
    key: item.hero + '/' + item.id, name: item.name, icon: item.icon, iconId: item.id, rarity: item.rarity,
    equipped: f.hero === item.hero && f.worn[item.slot]?.[0] === item.id, collect: item, action: () => onLocate(item),
  })) : tab === 'sets' ? (f.catalog?.sets ?? []).filter(set => set.name && match(set.name.ru + ' ' + set.name.en)).map(set => {
    const pictures = set.items.flatMap(id => {
      const icon = f.catalog?.items[id]?.styles.find(style => style.icon)?.icon;
      return icon ? [iconPath(id, icon)] : [];
    });
    return { key: set.key, name: t(set.name!), pictures, pieceCount: set.items.length, equipped: !!set.items.length && set.items.every(id => {
        const part = f.catalog?.items[id];
        return part && (part.default ? !f.worn[part.slot] : f.worn[part.slot]?.[0] === id);
      }), action: () => equipSet(set.items) };
  }) : (slot?.items ?? []).flatMap(id => {
    const item = f.catalog?.items[id];
    if (!slot || !item || !match(item.name.ru + ' ' + item.name.en) || (rarity && rarity !== item.rarity)) return [];
    const worn = item.default ? !equipped : equipped?.[0] === id;
    const icon = item.styles[worn && equipped ? equipped[1] : 0]?.icon ?? item.styles.find(s => s.icon)?.icon ?? undefined;
    const name = t(item.name);
    return [{ key: String(id), name, icon, iconId: id, rarity: item.rarity, equipped: worn,
      action: () => { void f.wear(slot.name, item.default || worn ? null : id); },
      preview: !item.default && !worn ? () => f.preview(slot.name, id) : undefined,
      collect: item.default ? undefined : { hero: f.hero, id, slot: slot.name, name, rarity: item.rarity, icon },
    }];
  });
  const rarities = [...new Set((slot?.items ?? []).flatMap(id => f.catalog?.items[id]?.rarity ?? []))];
  function clearHover() {
    setTooltip(undefined);
    void f.restorePreview();
  }
  function showTooltip(card: Card, element: HTMLElement) {
    const rect = element.getBoundingClientRect();
    setTooltip({ card, x: Math.max(8, Math.min(rect.left - 242, innerWidth - 244)), y: Math.min(rect.top, innerHeight - 166) });
  }

  return <aside className="df-pane df-armory" aria-label={copy('Арсенал', 'Armory')} onKeyDown={e => {
    if (e.key === 'Escape') { setMenu(undefined); clearHover(); }
  }}>
    <header className="df-pane-head df-armory-heading"><h2>{collection ? copy('Коллекция', 'Collection') : copy('Арсенал', 'Armory')}
      {!collection && <small>{tab === 'sets' ? copy('Полные комплекты', 'Full sets') : slot ? t(slot.text) : ''}</small>}</h2>
      <small>{cards.length} {copy('найдено', 'found')}</small></header>
    <div className={'df-armory-layout' + (collection ? ' is-collection' : '')}>
    {!collection &&
      <div className="df-slots" aria-label={copy('Экипировка героя', 'Hero equipment')}>
        {slots.map(s => {
          const value = f.worn[s.name];
          const id = value?.[0] ?? s.items.find(id => f.catalog?.items[id]?.default);
          const item = id ? f.catalog?.items[id] : undefined;
          const icon = item?.styles[value?.[1] ?? 0]?.icon;
          return <button key={s.name} title={t(s.text)} aria-label={t(s.text)} aria-pressed={tab === 'items' && s.name === slot?.name} onClick={() => {
            clearHover(); setSlot(s.name); setTab('items'); search(''); setRarity(''); setPage(1);
          }}>
            {id && icon ? <img src={iconPath(id, icon)} alt="" /> : <span className="df-slot-icon"><SlotGlyph slot={s.name} /></span>}
            <small>{t(s.text)}</small>{value && <b aria-hidden="true" />}
          </button>;
        })}
      </div>}
    <div className="df-armory-content">
    {!collection &&
      <div className="df-switch df-armory-tabs">
        <button aria-pressed={tab === 'items'} onClick={() => { clearHover(); setTab('items'); search(''); setPage(1); }}>{copy('Предметы', 'Items')}</button>
        <button aria-pressed={tab === 'sets'} onClick={() => { clearHover(); setTab('sets'); search(''); setPage(1); }}>{copy('Комплекты', 'Sets')}</button>
      </div>}
    <div className="df-armory-filters">
      <input type="search" value={query} onChange={e => { clearHover(); search(e.target.value); setPage(1); }}
        aria-label={collection ? copy('Поиск в коллекции', 'Search collection') : tab === 'sets' ? copy('Поиск комплекта', 'Search sets') : copy('Поиск предмета', 'Search items')}
        placeholder={copy('Поиск по названию…', 'Search by name…')} />
      {!collection && tab === 'items' && <ForgeSelect value={rarity} aria-label={copy('Редкость', 'Rarity')} onChange={e => { clearHover(); setRarity(e.target.value); setPage(1); }}>
        <option value="">{copy('Все редкости', 'All rarities')}</option>
        {rarities.map(r => <option key={r} value={r}>{r}</option>)}
      </ForgeSelect>}
    </div>
    {!collection && tab === 'items' && slot && equipped && selected && <div className="df-variants">
      {selected.styles.length > 1 && <ForgeSelect aria-label={copy('Стиль', 'Style')} value={equipped[1]} disabled={f.busy} onChange={e => void f.wear(slot.name, equipped[0], Number(e.target.value))}>
        {selected.styles.map((style, i) => <option key={i} value={i}>{style.name ? t(style.name) : copy('Стиль ', 'Style ') + (i + 1)}</option>)}
      </ForgeSelect>}
      {selected.prismatic && f.palette.length > 0 && <ForgeSelect aria-label={copy('Призматический самоцвет', 'Prismatic gem')} value={f.cosmetics.gems[slot.name] ?? ''} disabled={f.busy} onChange={e => void f.gem(slot.name, e.target.value || null)}>
        <option value="">{copy('Исходный цвет', 'Original colour')}</option>
        {f.palette.map(g => <option key={g.key} value={g.key}>{t(g.name)}</option>)}
      </ForgeSelect>}
      {!!selected.unusual?.length && <ForgeSelect aria-label={copy('Эффект Unusual', 'Unusual effect')} value={f.cosmetics.unusual[slot.name] ?? ''} disabled={f.busy} onChange={e => void f.unusual(slot.name, Number(e.target.value) || null)}>
        <option value="">{copy('Эффект Unusual', 'Unusual effect')}</option>
        {selected.unusual.map(effect => <option key={effect.id} value={effect.id}>{t(effect.name)}</option>)}
      </ForgeSelect>}
      {slot.name !== 'courier' && slot.name !== 'ward' && !!f.cosmetics.kinetics.length && <ForgeSelect aria-label={copy('Кинетический самоцвет', 'Kinetic gem')} value={f.cosmetics.kinetic[slot.name] ?? ''} disabled={f.busy} onChange={e => void f.kinetic(slot.name, Number(e.target.value) || null)}>
        <option value="">{copy('Кинетический самоцвет', 'Kinetic gem')}</option>
        {f.cosmetics.kinetics.map(g => <option key={g.id} value={g.id}>{t(g.name)}</option>)}
      </ForgeSelect>}
    </div>}
    {f.error === 'item' && <p className="df-inline-status" role="alert">{copy('Не удалось загрузить предмет', 'Item could not be loaded')}</p>}
    <div className={'df-scroll df-catalog' + (!collection && tab === 'sets' ? ' df-catalog-sets' : '')} aria-busy={f.busy} onScroll={clearHover}>
      {!cards.length && <p className="df-empty">{collection && !query
        ? copy('Добавляйте предметы в коллекцию через меню карточки.', 'Add items through a card’s context menu.')
        : f.busy ? copy('Загрузка…', 'Loading…') : copy('Ничего не найдено', 'No results')}</p>}
      {cards.slice(0, page * pageSize).map(card => <button key={card.key} className="df-gear" data-rarity={card.rarity}
        aria-pressed={card.equipped} disabled={!f.ready || f.busy} onClick={() => { clearHover(); card.action(); }}
        onPointerEnter={e => { if (e.pointerType === 'mouse') { showTooltip(card, e.currentTarget); card.preview?.(); } }}
        onPointerLeave={clearHover} onFocus={e => showTooltip(card, e.currentTarget)} onBlur={clearHover}
        onContextMenu={e => { e.preventDefault(); clearHover(); setMenu({ card, x: Math.min(e.clientX, innerWidth - 220), y: Math.min(e.clientY, innerHeight - 110) }); }}
        onKeyDown={e => { if (e.key === 'ContextMenu' || (e.shiftKey && e.key === 'F10')) {
          e.preventDefault(); clearHover(); const box = e.currentTarget.getBoundingClientRect();
          setMenu({ card, x: Math.min(box.left, innerWidth - 220), y: Math.min(box.bottom, innerHeight - 110) });
        } }}>
        {card.pictures?.length ? <span className="df-set-pictures" data-count={Math.min(card.pictures.length, 6)}>
          {card.pictures.slice(0, 6).map(src => <img src={src} key={src} alt="" loading="lazy" decoding="async" />)}
        </span> : card.icon && card.iconId ? <img src={iconPath(card.iconId, card.icon)} alt="" loading="lazy" decoding="async" /> :
          <span className="df-placeholder">{card.pieceCount ? <StackIcon weight="duotone" aria-hidden="true" /> : <SlotGlyph slot={card.collect?.slot ?? slot?.name ?? ''} />}</span>}
        <span className="df-card-name">{card.name}</span>
        <span className="df-card-action" aria-hidden="true">
          {card.equipped ? copy('Выбрано', 'Selected') : collection ? copy('Примерить', 'Try on') : copy('Надеть', 'Equip')}
        </span>
        {card.equipped && <span className="df-check" aria-label={copy('Надето', 'Equipped')}><CheckIcon aria-hidden="true" weight="bold" /></span>}
        {card.pieceCount && <small className="df-pieces">{card.pieceCount}</small>}
      </button>)}
      {page * pageSize < cards.length && <button className="df-more" onClick={() => setPage(n => n + 1)}>{copy('Показать ещё', 'Show more')}</button>}
    </div>
    </div>
    </div>
    {tooltip && !menu && <div className="df-tooltip" role="tooltip" data-rarity={tooltip.card.rarity} style={{ left: tooltip.x, top: tooltip.y }}>
      <strong>{tooltip.card.name}</strong>
      {tooltip.card.rarity && <small>{tooltip.card.rarity}</small>}
      <p>{tooltip.card.equipped ? copy('Надето', 'Equipped') : tooltip.card.preview ? copy('Нажмите, чтобы надеть', 'Click to equip') : tooltip.card.pieceCount ? tooltip.card.pieceCount + copy(' предметов', ' items') : copy('Нажмите, чтобы выбрать', 'Click to select')}</p>
    </div>}
    {menu && <div className="df-menu-mask" onPointerDown={() => setMenu(undefined)}>
      <div ref={menuRef} className="df-context" role="menu" style={{ left: Math.max(0, menu.x), top: Math.max(0, menu.y) }} onPointerDown={e => e.stopPropagation()}>
        <button role="menuitem" onClick={() => { setMenu(undefined); menu.card.action(); }}>{menu.card.equipped ? copy('Выбрать', 'Select') : copy('Применить', 'Apply')}</button>
        {menu.card.collect && <button role="menuitem" onClick={() => { onCollect(menu.card.collect!); setMenu(undefined); }}>
          {isCollected(menu.card.collect) ? copy('Убрать из коллекции', 'Remove from collection') : copy('В коллекцию', 'Add to collection')}
        </button>}
      </div>
    </div>}
  </aside>;
}
