import { useLang } from '../i18n';
import { BookmarkSimpleIcon } from '@phosphor-icons/react/dist/csr/BookmarkSimple';
import { BookOpenIcon } from '@phosphor-icons/react/dist/csr/BookOpen';
export function EmptyState({kind,onAction}:{kind:'collection'|'builds';onAction():void}) {
  const {t}=useLang();
  const collection=kind==='collection';
  return <section className="p-empty-state" data-geometry="empty">
    {collection ? <BookmarkSimpleIcon className="p-library-mark" aria-hidden="true"/> : <BookOpenIcon className="p-library-mark" aria-hidden="true"/>}
    <h3>{collection?t({ru:'Коллекция пуста',en:'Your collection is empty'}):t({ru:'Первая сборка',en:'Your first loadout'})}</h3>
    <p>{collection?t({ru:'Откройте меню предмета в арсенале и выберите «В коллекцию».',en:'Open an item’s menu in the armory and choose Add to collection.'}):t({ru:'Подберите экипировку героя и сохраните её здесь.',en:'Choose equipment for a hero, then save your loadout here.'})}</p>
    <button className="df-action" onClick={onAction}>{t({ru:'Открыть арсенал',en:'Open armory'})}</button>
  </section>;
}
