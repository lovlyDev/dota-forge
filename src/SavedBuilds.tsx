import { XIcon } from '@phosphor-icons/react/dist/csr/X';
import type { RefObject } from 'react';
import { useLang } from './i18n';
import { assets } from './useForge';
import { sharedOutfit, type SavedBuild } from './library';

export function SavedBuilds({ builds, busy, onOpen, onDelete }: { builds: SavedBuild[]; busy: boolean; onOpen(hero: string,address: string): void; onDelete(address: string): void }) {
  const { t } = useLang();
  const copy = (ru: string, en: string) => t({ ru, en });
  return (
    <aside className="df-pane df-armory">
        <header className="df-pane-head"><h2>{copy('Мои сборки', 'My builds')}</h2><small>{builds.length}</small></header>
        <div className="df-scroll df-builds">
          {!builds.length && <p className="df-empty">{copy('Сохранённые сборки появятся здесь.', 'Your saved loadouts will appear here.')}</p>}
          {builds.map(build => {
            const saved = sharedOutfit(build.address);
            return <div className="df-build" key={build.address}>
              <button disabled={busy || !saved} onClick={() => { if (saved) { onOpen(saved.hero, saved.address); } }}>
                {saved && <img src={assets + 'heroes/' + saved.hero + '/card.webp'} alt="" loading="lazy" />}
                <span>{build.name}</span>
              </button><button className="df-icon" aria-label={copy('Удалить сборку', 'Remove build') + ': ' + build.name}
                onClick={() => onDelete(build.address)}><XIcon aria-hidden="true" weight="bold" /></button>
            </div>;
          })}
        </div>
      </aside>
  );
}

export function SaveBuildDialog({ dialogRef, name, setName, onSave }: { dialogRef: RefObject<HTMLDialogElement | null>; name: string; setName(name: string): void; onSave(name: string): void }) {
  const { t } = useLang();
  const copy = (ru: string, en: string) => t({ ru, en });
  return (
    <dialog ref={dialogRef} className="df-dialog">
      <form method="dialog" onSubmit={() => {
        if (!name.trim()) return;
        onSave(name.trim());
      }}>
        <h2>{copy('Сохранить сборку', 'Save loadout')}</h2>
        <input aria-label={copy('Название сборки', 'Loadout name')} value={name} onChange={e => setName(e.target.value)} required maxLength={70} />
        <div><button type="button" onClick={() => dialogRef.current?.close()}>{copy('Отмена', 'Cancel')}</button>
          <button className="df-primary" disabled={!name.trim()}>{copy('Сохранить', 'Save')}</button></div>
      </form>
    </dialog>
  );
}
