import type { Catalog as SourceCatalog, CatalogItem as SourceItem, Loadout } from '../../vendor/dota-loadout/src/index.js';

export const loadoutAssets = import.meta.env.VITE_LOADOUT_ASSETS || 'https://loadout.nyan.cafe/';
const base = new URL(loadoutAssets.endsWith('/') ? loadoutAssets : loadoutAssets + '/', document.baseURI);
export const loadoutUrl = (path: string) => new URL(path, base).href;
export const itemThumbnail = (id: number) => loadoutUrl('items/' + id + '/icon0.webp');

export type CatalogItem = Omit<SourceItem, 'styles'> & {
  styles: (SourceItem['styles'][number] & {
    index: number;
    actor: boolean;
    available: boolean;
    effects: boolean;
  })[];
};
export type Catalog = Omit<SourceCatalog, 'items' | 'sets'> & {
  items: Record<number, CatalogItem>;
  sets: (SourceCatalog['sets'][number] & {available: boolean; portrait?: string})[];
};

type Pets = Awaited<ReturnType<Loadout['couriers']>>;
const petSlots = [
  ['courier', {ru: 'Курьер', en: 'Courier'}, 'couriers'],
  ['ward', {ru: 'Вард', en: 'Ward'}, 'wards'],
] as const;

export function forgeCatalog(source: SourceCatalog, pets?: Pets): Catalog {
  const slots = [...source.slots];
  const items: Catalog['items'] = {};
  function add(id: number, item: SourceItem) {
    items[id] = {...item, styles: item.styles.map((style, index) => ({
      ...style, index, available: true, actor: !!style.form,
      effects: !!(item.prismatic || item.unusual?.length),
      icon: style.icon && loadoutUrl('items/' + id + '/' + style.icon),
    }))};
  }
  for (const [id, item] of Object.entries(source.items)) add(Number(id), item);
  for (const [name, text, key] of petSlots) {
    const entries = pets?.[key];
    if (!entries?.length || slots.some(slot => slot.name === name)) continue;
    slots.push({name, text, items: entries.map(entry => entry.id)});
    for (const entry of entries) add(entry.id, {...entry, slot:name});
  }
  return {slots, items, sets: source.sets.map(set => ({
    ...set, available: set.items.every(id => !!items[id]?.styles[0]),
  }))};
}
