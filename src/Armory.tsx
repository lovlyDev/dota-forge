import { useExitContent } from './ui/useExitContent';
import { cachePortrait, usePortraits } from './media/portraits';
import { EmptyState } from './ui/EmptyState';
import { SectionHeading } from './ui/SectionHeading';
import { setPortrait } from './media/setPortrait';
import { heroPortrait } from './media/valveCatalog';
import { IconButton, ScrollArea, Search, Slider, Switch, Tab, Tabs } from './ui/Controls';
import { Tooltip, ContextMenu, Popover } from './ui/Surfaces';
import { EquipmentSlot, ItemCard, SetCard } from './ui/Cards';
import { CaretRightIcon } from '@phosphor-icons/react/dist/csr/CaretRight';
import { SlidersHorizontalIcon } from '@phosphor-icons/react/dist/csr/SlidersHorizontal';
import { LayoutIcon } from '@phosphor-icons/react/dist/csr/Layout';
import { CirclesThreePlusIcon } from '@phosphor-icons/react/dist/csr/CirclesThreePlus';
import type { CSSProperties } from 'react';
import { ForgeSelect } from './ForgeSelect';
import { CheckIcon } from '@phosphor-icons/react/dist/csr/Check';
import { CrownIcon } from '@phosphor-icons/react/dist/csr/Crown';
import { HandGrabbingIcon } from '@phosphor-icons/react/dist/csr/HandGrabbing';
import { MaskHappyIcon } from '@phosphor-icons/react/dist/csr/MaskHappy';
import { PersonSimpleIcon } from '@phosphor-icons/react/dist/csr/PersonSimple';
import { ShieldIcon } from '@phosphor-icons/react/dist/csr/Shield';
import { SparkleIcon } from '@phosphor-icons/react/dist/csr/Sparkle';
import { StackIcon } from '@phosphor-icons/react/dist/csr/Stack';
import { SwordIcon } from '@phosphor-icons/react/dist/csr/Sword';
import { TShirtIcon } from '@phosphor-icons/react/dist/csr/TShirt';
import { useEffect, useRef, useState } from 'react';
import { useLang } from './i18n';
import type { useForge } from './useForge';
import { itemThumbnail } from './media/forgeCatalog';
import { useStored, type Collected } from './library';

type ForgeState = ReturnType<typeof useForge>;
type Card = { key: string; name: string; portrait?: string; icon?: string; iconId?: number; rarity?: string; equipped: boolean; action(): void; preview?(): void; collect?: Collected; pieceCount?: number; pictures?: string[]; parts?: string[]; styles?: number; styleNames?: string[]; effects?: boolean; removable?: boolean; unavailable?: boolean };
const pageSize = 84;
const rarityOrder = ['common','uncommon','rare','mythical','legendary','immortal','arcana','ancient'];
const rarityRu: Record<string, string> = {
  common: 'Обычный', uncommon: 'Необычный', rare: 'Редкий', mythical: 'Мифический',
  legendary: 'Легендарный', immortal: 'Бессмертный', arcana: 'Аркана', ancient: 'Древний',
};
const iconPath = (id: number, icon: string) => /^https?:\/\//i.test(icon) ? icon : itemThumbnail(id);
const dotaImages = import.meta.env.BASE_URL + 'dota-assets/';
const slotIcons = {
  weapon: SwordIcon, head: CrownIcon, arms: HandGrabbingIcon, armor: ShieldIcon, back: TShirtIcon,
  legs: PersonSimpleIcon, persona_selector: MaskHappyIcon,
} as const;

function slotPreview(slot: string, hero: string) {
  if (slot === 'hero_base') return dotaImages + 'heroes/' + hero + '.png';
  if (slot === 'summon' || slot === 'pet') return dotaImages + 'slots/pet.png';
  if (slot === 'emblem') return dotaImages + 'slots/emblem.png';
  if (slot === 'taunt' && hero === 'juggernaut') return dotaImages + 'slots/juggernaut-taunt.png';
}

function SlotGlyph({ slot, hero }: { slot: string; hero: string }) {
  const base = slot.replace(/_persona_\d+$/, '');
  const preview = slotPreview(base, hero);
  if (preview) return <img src={preview} alt="" onError={event => {
    const portrait = heroPortrait(hero);
    if (base === 'hero_base' && event.currentTarget.getAttribute('src') !== portrait) event.currentTarget.src = portrait;
  }}/>;
  if (base === 'courier' || base === 'ward') return <span className="df-game-slot-glyph" data-slot={base} aria-hidden="true"/>;
  const Glyph = slotIcons[base as keyof typeof slotIcons] ?? LayoutIcon;
  return <Glyph weight="duotone" aria-hidden="true" />;
}

export function Armory({ open, inactive, onClose, f, collection, collected, onCollect, onLocate, onArmory }: {
  open: boolean; inactive?: boolean; onClose(): void; onArmory(): void; f: ForgeState; collection: boolean; collected: Collected[]; onCollect(item: Collected): void; onLocate(item: Collected): void;
}) {
  const { t, lang } = useLang();
  const copy = (ru: string, en: string) => t({ ru, en });
  const slotLabel = (slot: NonNullable<ForgeState['catalog']>['slots'][number]) => slot.name === 'ambient_effects'
    ? copy('Эффекты', 'Effects') : t(slot.text);
  const rarityName = (value: string) => copy(rarityRu[value] ?? value, value.charAt(0).toUpperCase() + value.slice(1));
  const [tab, setTab] = useState<'items' | 'sets'>('items');
  const [slotKey, setSlot] = useState('');
  const [query, search] = useState('');
  const [rarity, setRarity] = useState('');
  const [sort, setSort] = useState('catalog');
  const [page, setPage] = useState(1);
  const [tooltip, setTooltip] = useState<{ card: Card; x: number; y: number }>();
  const [menu, setMenu] = useState<{ card: Card; x: number; y: number }>();
  const visibleTooltip = useExitContent(menu ? undefined : tooltip);
  const visibleMenu = useExitContent(menu);
  const [portraits, setPortraits] = usePortraits(tab === 'sets' && !collection ? f.hero : undefined);
  const [density, setDensity] = useState(102);
  const [hoverPreview, setHoverPreview] = useStored<boolean>('hoverPreview', true);
  const scroll = useRef<HTMLDivElement>(null);
  const previousGear = useRef({hero:f.hero,worn:f.worn});
  const [changedSlots,setChangedSlots] = useState<string[]>([]);
  useEffect(()=>{
    const previous=previousGear.current;
    previousGear.current={hero:f.hero,worn:f.worn};
    const changed=previous.hero===f.hero ? Object.keys({...previous.worn,...f.worn}).filter(slot =>
      String(previous.worn[slot] ?? '') !== String(f.worn[slot] ?? '')) : [];
    setChangedSlots(changed);
    if (changed.length) {
      const timer=setTimeout(()=>setChangedSlots([]),175);
      return ()=>clearTimeout(timer);
    }
  },[f.hero,f.worn]);
  const menuOrigin = useRef<HTMLElement | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const persona = f.worn.persona_selector ?
    Object.keys(f.worn).find(key => /_persona_\d+$/.test(key))?.match(/_persona_(\d+)$/)?.[1] ?? '1' : undefined;
  const slots = (f.catalog?.slots ?? []).filter(slot => slot.persona
    ? String(slot.persona) === persona
    : !persona || !f.catalog?.slots.some(candidate => candidate.name === slot.name + '_persona_' + persona));
  const extra = ['courier','ward','taunt','emblem','global_effect'];
  const orderedSlots = [...slots.filter(s => !extra.includes(s.name)), ...slots.filter(s => extra.includes(s.name))];
  const slot = slots.find(s => s.name === slotKey) ?? slots[0];
  const equipped = slot && f.worn[slot.name];
  const selected = equipped && f.catalog?.items[equipped[0]];
  const isCollected = (item: Collected) => collected.some(x => x.hero === item.hero && x.id === item.id);
  const match = (name: string) => name.toLowerCase().includes(query.trim().toLowerCase());

  useEffect(() => { setSlot(''); setTooltip(undefined); setPage(1); }, [f.hero]);
  useEffect(() => { search(''); setRarity(''); setPage(1); setTooltip(undefined); }, [collection]);
  useEffect(() => { if (menu) menuRef.current?.querySelector('button')?.focus(); }, [menu]);
  useEffect(() => { if (!open) { setMenu(undefined); setTooltip(undefined); } }, [open]);
  useEffect(() => { if (scroll.current) scroll.current.scrollTop = 0; }, [f.hero, collection, tab, slotKey, query, rarity, sort]);

  async function equipSet(key: string, ids: number[]) {
    const outfit = Object.fromEntries(ids.flatMap(id => {
      const item = f.catalog?.items[id];
      return item && !item.default ? [[item.slot, id]] : [];
    }));
    if (await f.show(f.hero, outfit) && f.canvas.current) {
      const portrait = await setPortrait(f.canvas.current, location.hash);
      if (portrait) {
        const cacheKey = f.hero + '/' + key + '/' + ids.join(',');
        setPortraits(previous => ({...previous, [cacheKey]: portrait}));
        void cachePortrait(f.hero, cacheKey, portrait);
      }
    }
  }

  const entries: Card[] = collection ? collected.filter(item => match(item.name)).map(item => ({
    key: item.hero + '/' + item.id, name: item.name, icon: item.icon, iconId: item.id, rarity: item.rarity,
    equipped: f.hero === item.hero && f.worn[item.slot]?.[0] === item.id, collect: item, action: () => onLocate(item),
  })) : tab === 'sets' ? (f.catalog?.sets ?? []).filter(set => set.name && match(set.name.ru + ' ' + set.name.en)).map(set => {
    const pictures = set.items.flatMap(id => {
      const icon = f.catalog?.items[id]?.styles.find(style => style.icon)?.icon;
      return icon ? [iconPath(id, icon)] : [];
    });
    const parts = set.items.flatMap(id => f.catalog?.items[id] ?? []);
    const rarity = parts.map(p => p.rarity).sort((a,b) => rarityOrder.indexOf(b) - rarityOrder.indexOf(a))[0];
    return { portrait: set.portrait ?? portraits[f.hero + '/' + set.key + '/' + set.items.join(',')], rarity, parts: parts.map(p => t(p.name)), styles: Math.max(1,...parts.map(p => p.styles.length)), unavailable: !set.available,
      styleNames: [...new Set(parts.flatMap(p => p.styles.flatMap(style => style.name ? [t(style.name)] : [])))],
      effects: parts.some(p => p.styles.some(style => style.effects)), key: set.key, name: t(set.name!), pictures, pieceCount: set.items.length, equipped: !!set.items.length && set.items.every(id => {
        const part = f.catalog?.items[id];
        return part && (part.default ? !f.worn[part.slot] : f.worn[part.slot]?.[0] === id);
      }), action: () => void equipSet(set.key, set.items) };
  }) : (slot?.items ?? []).flatMap(id => {
    const item = f.catalog?.items[id];
    if (!slot || !item || !match(item.name.ru + ' ' + item.name.en)) return [];
    const worn = item.default ? !equipped : equipped?.[0] === id;
    const icon = item.styles.find(style => style.index === (worn && equipped ? equipped[1] : 0))?.icon ?? item.styles.find(s => s.icon)?.icon ?? undefined;
    const name = t(item.name);
    return [{ removable: !item.default, styles: item.styles.length, effects: item.styles.some(style => style.effects), unavailable: !item.styles[0]?.available && !worn, key: String(id), name, icon, iconId: id, rarity: item.rarity, equipped: worn,
      action: () => { void f.wear(slot.name, item.default || worn ? null : id); },
      preview: !item.default && !worn ? () => f.preview(slot.name, id) : undefined,
      collect: item.default ? undefined : { hero: f.hero, id, slot: slot.name, name, rarity: item.rarity, icon },
    }];
  });
  const rarities = rarityOrder.filter(value => entries.some(card => card.rarity === value));
  const cards = entries.filter(card => !rarity || card.rarity === rarity);
  if (sort === 'name') cards.sort((a, b) => a.name.localeCompare(b.name, lang));
  if (sort === 'rarity') cards.sort((a, b) => rarityOrder.indexOf(b.rarity ?? '') - rarityOrder.indexOf(a.rarity ?? ''));
  function clearHover() {
    setTooltip(undefined);
    void f.restorePreview();
  }
  function showTooltip(card: Card, element: HTMLElement) {
    const rect = element.getBoundingClientRect();
    setTooltip({ card, x: Math.max(8, Math.min(rect.left - 242, innerWidth - 244)), y: Math.max(4, Math.min(rect.top, innerHeight - (card.parts ? innerHeight * .45 : 165))) });
  }

  return <aside hidden={inactive} inert={!open} data-open={open} className="df-pane df-armory" aria-label={collection ? copy('Коллекция', 'Collection') : copy('Арсенал', 'Armory')} onKeyDown={e => {
    if (e.key === 'Escape') { setMenu(undefined); if (menu) menuOrigin.current?.focus(); clearHover(); }
  }}>
    <SectionHeading title={collection ? copy('Коллекция','Collection') : copy('Арсенал','Armory')}
      subtitle={collection ? undefined : tab === 'sets' ? copy('Полные комплекты','Full sets') : slot && slotLabel(slot)}
      count={cards.length}
      action={<IconButton onClick={onClose} aria-label={copy('Свернуть правую панель', 'Collapse right panel')}><CaretRightIcon aria-hidden="true" /></IconButton>}/>
    <div className={'df-armory-layout' + (collection ? ' is-collection' : '')}>
    {!collection &&
      <div className="df-slots" role="group" aria-label={copy('Экипировка героя', 'Hero equipment')}>
        {orderedSlots.map(s => {
          const value = f.worn[s.name];
          const id = value?.[0] ?? s.items.find(id => f.catalog?.items[id]?.default);
          const item = id ? f.catalog?.items[id] : undefined;
          const icon = item?.styles.find(style => style.index === (value?.[1] ?? 0))?.icon;
          const firstTauntId = s.name === 'taunt' && f.hero !== 'juggernaut'
            ? s.items.find(id => f.catalog?.items[id]?.styles[0]?.icon)
            : undefined;
          const tauntIcon = firstTauntId && f.catalog?.items[firstTauntId]?.styles[0]?.icon;
          const preview = id && icon ? iconPath(id, icon) : firstTauntId && tauntIcon ? iconPath(firstTauntId, tauntIcon) : undefined;
          return <EquipmentSlot key={s.name} data-rarity={value ? item?.rarity : undefined} data-preview={f.previewing && s.name === slot?.name} data-worn={!!value} data-changed={changedSlots.includes(s.name)} data-extra-start={s === orderedSlots.find(part => extra.includes(part.name))} title={slotLabel(s)} aria-label={slotLabel(s)} aria-pressed={tab === 'items' && s.name === slot?.name} onClick={() => {
            clearHover(); setSlot(s.name); setTab('items'); search(''); setRarity(''); setPage(1);
          }}>
            <span className="df-slot-picture">{preview ? <img src={preview} alt="" /> : <span className="df-slot-icon"><SlotGlyph slot={s.name} hero={f.hero} /></span>}</span>
            <small>{slotLabel(s)}</small>{value && <b aria-hidden="true" />}
          </EquipmentSlot>;
        })}
      </div>}
    <div className="df-armory-content">
    {!collection &&
      <Tabs className="df-armory-tabs" aria-label={copy('Каталог арсенала', 'Armory catalog')}>
        <Tab aria-pressed={tab === 'items'} onClick={() => { clearHover(); setTab('items'); search(''); setRarity(''); setPage(1); }}>{copy('Предметы', 'Items')}</Tab>
        <Tab aria-pressed={tab === 'sets'} onClick={() => { clearHover(); setTab('sets'); search(''); setRarity(''); setPage(1); }}>{copy('Комплекты', 'Sets')}</Tab>
      </Tabs>}
    <div className="df-armory-filters">
      <Popover label={copy('Вид каталога','Catalog view')} icon={<SlidersHorizontalIcon aria-hidden="true"/>}>
        <label>{copy('Размер карточек','Card size')}<Slider min="94" max="174" step="8" value={density} onChange={e => setDensity(Number(e.target.value))}/></label>
        <Switch checked={hoverPreview} onChange={e => {clearHover(); setHoverPreview(e.target.checked);}}>{copy('Предпросмотр при наведении','Preview on hover')}</Switch>
        <div className="p-option-field">
          <span>{copy('Сортировка', 'Sort order')}</span>
          <ForgeSelect aria-label={copy('Сортировка', 'Sort order')} value={sort} onChange={e => { clearHover(); setSort(e.target.value); setPage(1); }}>
            <option value="catalog">{copy('Порядок каталога', 'Catalog order')}</option>
            <option value="name">{copy('По названию', 'By name')}</option>
            <option value="rarity">{copy('По редкости', 'By rarity')}</option>
          </ForgeSelect>
        </div>
      </Popover>
      <Search value={query} onChange={e => { clearHover(); search(e.target.value); setPage(1); }}
        aria-label={collection ? copy('Поиск в коллекции', 'Search collection') : tab === 'sets' ? copy('Поиск комплекта', 'Search sets') : copy('Поиск предмета', 'Search items')}
        placeholder={collection ? copy('Найти предмет…', 'Find item…') : tab === 'sets' ? copy('Найти комплект…', 'Find set…') : copy('Найти предмет…', 'Find item…')} />
      <ForgeSelect value={rarity} aria-label={copy('Редкость', 'Rarity')} onChange={e => { clearHover(); setRarity(e.target.value); setPage(1); }}>
        <option value="">{copy('Все редкости', 'All rarities')}</option>
        {[...new Set([...rarities, ...(rarity ? [rarity] : [])])].map(r => <option key={r} value={r}>{rarityName(r)}</option>)}
      </ForgeSelect>
    </div>
    {!collection && tab === 'items' && slot && equipped && selected && <div className="df-variants">
      {selected.styles.length > 1 && <ForgeSelect aria-label={copy('Стиль', 'Style')} value={equipped[1]} disabled={f.busy} onChange={e => void f.wear(slot.name, equipped[0], Number(e.target.value))}>
        {selected.styles.map(style => <option key={style.index} value={style.index} disabled={!style.available}>{style.name ? t(style.name) : copy('Стиль ', 'Style ') + (style.index + 1)}</option>)}
      </ForgeSelect>}
    </div>}
    {f.error === 'item' && <p className="df-inline-status" role="alert">{copy('Не удалось загрузить предмет', 'Item could not be loaded')}</p>}
    <ScrollArea ref={scroll} style={{'--card-width': density / 16 + 'rem'} as CSSProperties} className={'df-catalog' + (!collection && tab === 'sets' ? ' df-catalog-sets' : '')} aria-busy={f.busy} onScroll={tooltip || f.previewing ? clearHover : undefined}>
      {collection && !collected.length && !query && <EmptyState kind="collection" onAction={onArmory}/>}
      {!cards.length && !(collection && !collected.length && !query) && <p className="df-empty">{collection && !query
        ? copy('Добавляйте предметы в коллекцию через меню карточки.', 'Add items through a card’s context menu.')
        : f.busy ? copy('Загрузка…', 'Loading…') : copy('Ничего не найдено', 'No results')}</p>}
      {cards.slice(0, page * pageSize).map(card => {
        const CardComponent = card.pieceCount ? SetCard : ItemCard;
        return <CardComponent key={card.key} data-rarity={card.rarity}
        aria-pressed={card.equipped} aria-disabled={card.unavailable || undefined} disabled={!f.ready || (collection || tab === 'sets' ? f.busy : !f.acceptingWear)} onClick={() => { if (!card.unavailable) { clearHover(); card.action(); } }}
        onPointerEnter={e => { if (e.pointerType === 'mouse') { showTooltip(card, e.currentTarget); if (hoverPreview) card.preview?.(); } }}
        onPointerLeave={clearHover} onFocus={e => showTooltip(card, e.currentTarget)} onBlur={clearHover}
        onContextMenu={e => { e.preventDefault(); menuOrigin.current = e.currentTarget; clearHover(); setMenu({ card, x: Math.min(e.clientX, innerWidth - 220), y: Math.min(e.clientY, innerHeight - 110) }); }}
        onKeyDown={e => { if (e.key === 'ContextMenu' || (e.shiftKey && e.key === 'F10')) {
          e.preventDefault(); menuOrigin.current = e.currentTarget; clearHover(); const box = e.currentTarget.getBoundingClientRect();
          setMenu({ card, x: Math.min(box.left, innerWidth - 220), y: Math.min(box.bottom, innerHeight - 110) });
        } }}>
        {card.portrait ? <img className="p-set-portrait" loading="lazy" decoding="async" src={card.portrait} alt="" /> : card.pictures?.length ? <span className="df-set-pictures" data-count={Math.min(card.pictures.length, 6)}>
          {card.pictures.slice(0, 6).map(src => <img src={src} key={src} alt="" loading="lazy" decoding="async" />)}
        </span> : card.icon && card.iconId ? <img src={iconPath(card.iconId, card.icon)} alt="" loading="lazy" decoding="async" /> :
          <span className="df-placeholder">{card.pieceCount ? <StackIcon weight="duotone" aria-hidden="true" /> : <SlotGlyph slot={card.collect?.slot ?? slot?.name ?? ''} hero={card.collect?.hero ?? f.hero} />}</span>}
        <span className="df-card-caption"><span className="df-card-name">{card.name}</span>
          {card.rarity && <small className="df-card-rarity">{rarityName(card.rarity)}</small>}
        </span>
        {(!!card.effects || (card.styles ?? 0) > 1) && <span className="p-card-meta">
          {card.effects && <SparkleIcon aria-label={copy('Эффекты','Effects')}/>}
          {(card.styles ?? 0) > 1 && <><CirclesThreePlusIcon aria-label={copy('Стили','Styles')}/>{card.styles}</>}
        </span>}
        {card.equipped && <span className="df-check" aria-label={copy('Надето', 'Equipped')}><CheckIcon aria-hidden="true" weight="bold" /></span>}
        {card.pieceCount && <small className="df-pieces">{card.pieceCount}</small>}
      </CardComponent>; })}
      {page * pageSize < cards.length && <button className="df-more" onClick={() => setPage(n => n + 1)}>{copy('Показать ещё', 'Show more')}</button>}
    </ScrollArea>
    </div>
    </div>
    {visibleTooltip && !menu && <Tooltip aria-hidden={!tooltip} data-exiting={!tooltip} data-rarity={visibleTooltip.card.rarity} style={{ left: visibleTooltip.x, top: visibleTooltip.y }}>
      <strong>{visibleTooltip.card.name}</strong>
      {visibleTooltip.card.unavailable && <small>{copy('Часть ресурсов 3D недоступна', 'Some 3D assets are unavailable')}</small>}
      {visibleTooltip.card.rarity && <small>{rarityName(visibleTooltip.card.rarity)}</small>}
      {visibleTooltip.card.pieceCount && <small>{copy('Предметов','Pieces')} · {visibleTooltip.card.pieceCount}</small>}
      {visibleTooltip.card.parts && <p>{visibleTooltip.card.parts.join(' · ')}</p>}
      {(visibleTooltip.card.styles ?? 0) > 1 && <p>{copy('Стили','Styles')} · {visibleTooltip.card.styleNames?.join(', ') || visibleTooltip.card.styles}</p>}
      {visibleTooltip.card.effects && <p>{copy('Особые эффекты','Special effects')}</p>}
      <p>{visibleTooltip.card.equipped ? copy('Надето', 'Equipped') : visibleTooltip.card.preview ? copy('Нажмите, чтобы надеть', 'Click to equip') : visibleTooltip.card.pieceCount ? copy('Нажмите, чтобы надеть комплект','Click to equip set') : copy('Нажмите, чтобы выбрать', 'Click to select')}</p>
    </Tooltip>}
    {visibleMenu && <div className="df-menu-mask" inert={!menu} data-exiting={!menu} onPointerDown={() => setMenu(undefined)}>
      <ContextMenu ref={menuRef} style={{ left: Math.max(0, visibleMenu.x), top: Math.max(0, visibleMenu.y) }} onPointerDown={e => e.stopPropagation()}>
        <button role="menuitem" disabled={visibleMenu.card.unavailable} onClick={() => { setMenu(undefined); visibleMenu.card.action(); }}>{visibleMenu.card.equipped && visibleMenu.card.removable ? copy('Снять', 'Unequip') : copy('Надеть', 'Equip')}</button>
        {visibleMenu.card.collect && <button role="menuitem" onClick={() => { onCollect(visibleMenu.card.collect!); setMenu(undefined); }}>
          {isCollected(visibleMenu.card.collect) ? copy('Убрать из коллекции', 'Remove from collection') : copy('В коллекцию', 'Add to collection')}
        </button>}
      </ContextMenu>
    </div>}
  </aside>;
}
