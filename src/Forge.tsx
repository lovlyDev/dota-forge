import { useEffect, useRef, useState } from 'react';
import { useLang } from './i18n';
import { assets, useForge } from './useForge';
import licenseUrl from '../vendor/dota-loadout/LICENSE?url&no-inline';
import noticeUrl from '../vendor/dota-loadout/NOTICE?url&no-inline';

const groups = [
  ['any', 'Все', 'All'], ['str', 'Сила', 'Strength'], ['agi', 'Ловкость', 'Agility'],
  ['int', 'Интеллект', 'Intelligence'], ['all', 'Универсальные', 'Universal'],
] as const;

function sharedOutfit(hash: string) {
  if (hash.length > 2048) return;
  try {
    const [hero, gear, extra] = decodeURIComponent(hash.slice(1)).split('/');
    const item = /^[a-z][a-z0-9_]*=\d+(?:\.\d+)?(?:~\w+)?(?:!\d+)?(?:\^\d+)?$/i;
    if (!/^[a-z][a-z0-9_]*$/.test(hero) || extra !== undefined) return;
    return { hero, address: gear ? `#${hero}/${gear.split(',').filter(part => item.test(part)).join(',')}` : `#${hero}` };
  } catch {
    return undefined;
  }
}

export function Forge() {
  const { lang, setLang, t } = useLang();
  const copy = (ru: string, en: string) => t({ ru, en });
  const f = useForge();
  const initialized = useRef(false);
  const [query, setQuery] = useState('');
  const [attribute, setAttribute] = useState('any');
  const [inventory, setInventory] = useState<'items' | 'sets'>('items');
  const [slotName, setSlot] = useState('');
  const [itemQuery, setItemQuery] = useState('');
  const [backdrop, setBackdrop] = useState('');
  const [zoom, setZoom] = useState(1);
  const [shareStatus, setShareStatus] = useState('');
  const hero = f.roster.find(h => h.id === f.hero);
  const sceneArt = backdrop === 'none' ? undefined : backdrop || f.screens[0]?.id;
  const slots = f.catalog?.slots ?? [];
  const slot = slots.find(s => s.name === slotName) ?? slots[0];
  const worn = slot && f.worn[slot.name];
  const items = (slot?.items ?? []).flatMap(id => {
    const item = f.catalog?.items[id];
    return item && t(item.name).toLowerCase().includes(itemQuery.trim().toLowerCase()) ? [{ id, item }] : [];
  });
  const heroes = f.roster.filter(h => (attribute === 'any' || h.attribute === attribute)
    && (t(h.name) + ' ' + h.id).toLowerCase().includes(query.trim().toLowerCase()));

  useEffect(() => {
    if (initialized.current || !f.roster.length) return;
    initialized.current = true;
    const shared = sharedOutfit(location.hash);
    if (shared && f.roster.some(h => h.id === shared.hero)) void f.show(shared.hero, shared.address);
    else void f.show(f.hero);
  }, [f]);

  function choose(id: string) {
    setSlot('');
    setInventory('items');
    setItemQuery('');
    setBackdrop('');
    setZoom(1);
    f.zoom(1);
    setShareStatus('');
    void f.show(id);
  }

  function equipSet(ids: number[]) {
    const outfit = Object.fromEntries(ids.flatMap(id => {
      const item = f.catalog?.items[id];
      return item && !item.default ? [[item.slot, id]] : [];
    }));
    setShareStatus('');
    void f.show(f.hero, outfit);
  }

  async function share() {
    try {
      await navigator.clipboard.writeText(location.href);
      setShareStatus(copy('Ссылка скопирована', 'Link copied'));
    } catch {
      setShareStatus(copy('Ссылка на комплект в адресной строке', 'The loadout link is in the address bar'));
    }
  }

  return (
    <>
      <header className="forge-bar">
        <div className="forge-bar-inner">
          <a className="forge-brand" href="./"><span aria-hidden="true">◆</span> DOTA FORGE</a>
          <a className="forge-home" href="https://lovlydev.ru/">← {copy('Портфолио', 'Portfolio')}</a>
          <div className="forge-languages" aria-label="Language">
            {(['ru', 'en'] as const).map(l => <button key={l} aria-pressed={lang === l} onClick={() => setLang(l)}>{l.toUpperCase()}</button>)}
          </div>
        </div>
      </header>
      <main className="forge">
        <div className="forge-workspace">
          <section className="forge-panel forge-roster" id="heroes" aria-labelledby="forge-roster-title">
            <div className="forge-panel-heading"><h2 id="forge-roster-title">{copy('Герои', 'Heroes')}</h2><span>{heroes.length}</span></div>
            <input type="search" aria-label={copy('Поиск героя', 'Search heroes')} placeholder={copy('Поиск героя…', 'Search heroes…')} value={query} onChange={e => setQuery(e.target.value)} />
            <div className="forge-filters" aria-label={copy('Главный атрибут', 'Primary attribute')}>
              {groups.map(([id, ru, en]) => <button key={id} aria-pressed={attribute === id} onClick={() => setAttribute(id)}>{copy(ru, en)}</button>)}
            </div>
            {f.rosterError ? (
              <button onClick={f.retryRoster}>{copy('Каталог недоступен. Повторить', 'Catalog unavailable. Retry')}</button>
            ) : !f.roster.length ? <p role="status">{copy('Загружаем героев…', 'Loading heroes…')}</p> : (
              <div className="forge-roster-list">
                {!heroes.length && <p>{copy('Герои не найдены', 'No heroes found')}</p>}
                {heroes.map(h => (
                  <button className="forge-hero" key={h.id} aria-pressed={h.id === f.hero} disabled={f.busy} onClick={() => choose(h.id)}>
                    <img src={`${assets}heroes/${h.id}/card.webp`} alt="" loading="lazy" />
                    <span>{t(h.name)}</span>
                  </button>
                ))}
              </div>
            )}
          </section>
          <section className="forge-stage" aria-label={copy('Трёхмерная сцена героя', '3D hero stage')}>
            <div className="forge-view" style={sceneArt ? { '--scene-art': `url("${assets}screens/${Number(sceneArt)}.webp")` } as React.CSSProperties : undefined}>
              <div className="forge-hero-title">
                <p className="forge-kicker">{groups.find(([id]) => id === hero?.attribute)?.[lang === 'ru' ? 1 : 2] ?? 'DOTA 2'}</p>
                <h1>{hero ? t(hero.name) : 'Juggernaut'}</h1>
                <a className="forge-choose" href="#heroes" onClick={e => {
                  e.preventDefault();
                  document.getElementById('heroes')?.scrollIntoView({ block: 'nearest' });
                  document.querySelector<HTMLInputElement>('.forge-roster input')?.focus({ preventScroll: true });
                }}>{copy('Сменить героя', 'Change hero')} ↓</a>
              </div>
              <canvas ref={f.canvas} aria-label={copy('Модель героя. Перетяните для поворота', 'Hero model. Drag to rotate')} />
              {!f.ready && <div className="forge-scene-status">
                {f.error === 'scene' ? <>
                  <p role="alert">{copy('Сцена недоступна. Проверьте WebGL и подключение к сети.', 'Scene unavailable. Check WebGL and your connection.')}</p>
                  <button onClick={() => {
                    const shared = sharedOutfit(location.hash);
                    void f.show(f.hero, shared?.hero === f.hero ? shared.address : undefined);
                  }}>{copy('Повторить', 'Retry')}</button>
                </> : f.rosterError ? <p>{copy('Каталог героев недоступен', 'Hero catalog unavailable')}</p> : <p role="status">{copy('Загружаем модель…', 'Loading model…')}{f.progress !== undefined && ` ${f.progress}%`}</p>}
              </div>}
              <p className="forge-stage-hint">{copy('Перетащите модель для поворота', 'Drag the model to rotate')}</p>
            </div>
            <div className="forge-controls">
              <button disabled={!f.ready} aria-label={copy('Повернуть влево', 'Rotate left')} onClick={() => f.rotate(-Math.PI / 6)}>↶</button>
              <button disabled={!f.ready} aria-label={copy('Повернуть вправо', 'Rotate right')} onClick={() => f.rotate(Math.PI / 6)}>↷</button>
              <button disabled={!f.ready} aria-pressed={f.paused} onClick={f.togglePause}>{f.paused ? copy('Продолжить', 'Resume') : copy('Пауза', 'Pause')}</button>
              <input className="forge-zoom" type="range" min="0.6" max="2.4" step="0.1" value={zoom}
                aria-label={copy('Приближение героя', 'Hero zoom')} disabled={!f.ready}
                onChange={e => { const value = Number(e.target.value); setZoom(value); f.zoom(value); }} />
              <select aria-label={copy('Анимация', 'Animation')} disabled={!f.ready || f.busy} value={f.animations.some(a => a.name === f.animation) ? f.animation : ''} onChange={e => f.play(e.target.value)}>
                <option value="">{copy('Анимация', 'Animation')}</option>
                {f.animations.map(a => <option key={a.name} value={a.name}>{a.name.replaceAll('_', ' ')}</option>)}
              </select>
              <select aria-label={copy('Фон сцены', 'Stage backdrop')} value={backdrop} onChange={e => setBackdrop(e.target.value)}>
                <option value="">{copy('Фон героя', 'Hero backdrop')}</option>
                <option value="none">{copy('Тёмная сцена', 'Dark stage')}</option>
                {f.screens.map(s => <option key={s.id} value={s.id}>{t(s.name)}</option>)}
              </select>
            </div>
          </section>
          <section className="forge-panel forge-equipment" aria-labelledby="forge-equipment-title">
            <div className="forge-panel-heading"><h2 id="forge-equipment-title">{copy('Снаряжение', 'Equipment')}</h2><span>{f.catalog ? Object.keys(f.catalog.items).length : '—'}</span></div>
            <div className="forge-inventory-tabs">
              <button aria-pressed={inventory === 'items'} onClick={() => setInventory('items')}>{copy('Предметы', 'Items')}</button>
              <button aria-pressed={inventory === 'sets'} onClick={() => setInventory('sets')}>{copy('Комплекты', 'Sets')}</button>
            </div>
            {inventory === 'sets' ? <div className="forge-items forge-sets" aria-busy={f.busy}>
              {f.catalog?.sets.map(set => {
                if (!set.name) return null;
                const id = set.items.find(id => f.catalog?.items[id]?.styles[0]?.icon);
                const icon = id && f.catalog?.items[id]?.styles[0]?.icon;
                return <button key={set.key} disabled={!f.ready || f.busy} onClick={() => equipSet(set.items)}>
                  {icon && <img src={`${assets}items/${id}/${icon}`} loading="lazy" alt="" />}
                  <span>{t(set.name)}<small>{set.items.length} {copy('предм.', 'items')}</small></span>
                </button>;
              })}
              {f.ready && !f.catalog?.sets.some(s => s.name) && <p>{copy('У героя нет готовых комплектов', 'No sets for this hero')}</p>}
            </div> : <>
            <div className="forge-slots" aria-label={copy('Слоты снаряжения', 'Equipment slots')}>
              {slots.map(s => <button key={s.name} title={t(s.text)} disabled={f.busy} aria-pressed={slot?.name === s.name} onClick={() => { setSlot(s.name); setItemQuery(''); }}>
                {f.worn[s.name] && <span aria-hidden="true">◆ </span>}{t(s.text)}
              </button>)}
            </div>
            <input type="search" aria-label={copy('Поиск предметов в слоте', 'Search items in slot')} placeholder={copy('Поиск предмета…', 'Search items…')} value={itemQuery} onChange={e => setItemQuery(e.target.value)} />
            {f.error === 'item' && <p role="alert">{copy('Предмет не загрузился. Попробуйте ещё раз.', 'Item failed to load. Try again.')}</p>}
            <div className="forge-items" aria-busy={f.busy}>
              {slot && <button className="forge-default" aria-pressed={!worn} disabled={!f.ready || f.busy} onClick={() => void f.wear(slot.name, null)}>{copy('Стандартный предмет', 'Default item')}</button>}
              {slot && items.filter(({ item }) => !item.default).map(({ id, item }) => {
                const current = worn?.[0] === id;
                const style = current ? worn[1] : 0;
                const icon = item.styles[style]?.icon ?? item.styles.find(s => s.icon)?.icon;
                return (
                  <div className="forge-item" key={id} data-rarity={item.rarity}>
                    <button aria-pressed={current} disabled={!f.ready || f.busy} onClick={() => { setShareStatus(''); void f.wear(slot.name, id, style); }}>
                      {icon ? <img src={`${assets}items/${id}/${icon}`} alt="" loading="lazy" /> : <span className="forge-item-mark" aria-hidden="true">◆</span>}
                      <span>{t(item.name)}<small>{item.rarity}</small></span>
                    </button>
                    {current && item.styles.length > 1 && <select aria-label={copy('Стиль предмета', 'Item style')} disabled={f.busy} value={style} onChange={e => void f.wear(slot.name, id, Number(e.target.value))}>
                      {item.styles.map((s, i) => <option key={i} value={i}>{s.name ? t(s.name) : `${copy('Стиль', 'Style')} ${i + 1}`}</option>)}
                    </select>}
                    {current && !!item.prismatic && f.palette.length > 0 && <select aria-label={copy('Призматический самоцвет', 'Prismatic gem')} disabled={f.busy} value={f.cosmetics.gems[slot.name] ?? ''} onChange={e => void f.gem(slot.name, e.target.value || null)}>
                      <option value="">{copy('Исходный цвет', 'Original colour')}</option>
                      {f.palette.map(g => <option key={g.key} value={g.key}>{t(g.name)}</option>)}
                    </select>}
                    {current && !!item.unusual?.length && <select aria-label={copy('Эффект Unusual', 'Unusual effect')} disabled={f.busy} value={f.cosmetics.unusual[slot.name] ?? ''} onChange={e => void f.unusual(slot.name, e.target.value ? Number(e.target.value) : null)}>
                      <option value="">{copy('Эффект Unusual', 'Unusual effect')}</option>
                      {item.unusual.map(effect => <option key={effect.id} value={effect.id}>{t(effect.name)}</option>)}
                    </select>}
                    {current && !!f.cosmetics.kinetics.length && <select aria-label={copy('Кинетический самоцвет', 'Kinetic gem')} disabled={f.busy} value={f.cosmetics.kinetic[slot.name] ?? ''} onChange={e => void f.kinetic(slot.name, e.target.value ? Number(e.target.value) : null)}>
                      <option value="">{copy('Кинетический самоцвет', 'Kinetic gem')}</option>
                      {f.cosmetics.kinetics.map(g => <option key={g.id} value={g.id}>{t(g.name)}</option>)}
                    </select>}
                  </div>
                );
              })}
              {slot && !items.length && <p>{copy('Предметы не найдены', 'No items found')}</p>}
            </div>
            </>}
            <div className="forge-actions">
              <button disabled={!f.ready || f.busy} onClick={() => { setShareStatus(''); void f.show(f.hero); }}>{copy('Сбросить', 'Reset')}</button>
              <button className="forge-primary" disabled={!f.ready || f.busy} onClick={() => void share()}>{copy('Поделиться', 'Share loadout')}</button>
            </div>
            {shareStatus && <p className="forge-feedback" role="status">{shareStatus}</p>}
          </section>
        </div>
        <footer className="forge-footer">
          <span>{copy('Неофициальная примерочная. Игровые ресурсы принадлежат Valve.', 'Unofficial loadout viewer. Game assets belong to Valve.')}</span>
          <div className="forge-credits"><a href="https://github.com/justkiddingxd/dota-loadout">dota-loadout</a><a href={licenseUrl}>MIT</a><a href={noticeUrl}>{copy('Авторы и права', 'Credits')}</a></div>
        </footer>
      </main>
    </>
  );
}
