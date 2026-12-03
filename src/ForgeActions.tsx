import { ArrowArcLeftIcon } from '@phosphor-icons/react/dist/csr/ArrowArcLeft';
import { ArrowArcRightIcon } from '@phosphor-icons/react/dist/csr/ArrowArcRight';
import { ArrowCounterClockwiseIcon } from '@phosphor-icons/react/dist/csr/ArrowCounterClockwise';
import { FloppyDiskIcon } from '@phosphor-icons/react/dist/csr/FloppyDisk';
import { InfoIcon } from '@phosphor-icons/react/dist/csr/Info';
import { LinkSimpleIcon } from '@phosphor-icons/react/dist/csr/LinkSimple';
import { ShuffleIcon } from '@phosphor-icons/react/dist/csr/Shuffle';
import { useLang } from './i18n';
import type { useForge } from './useForge';
import licenseUrl from '../vendor/dota-loadout/LICENSE?url&no-inline';
import noticeUrl from '../vendor/dota-loadout/NOTICE?url&no-inline';

export function ForgeActions({ f, status, onRandomize, onShare, onSave }: { f: ReturnType<typeof useForge>; status: string; onRandomize(): void; onShare(): void; onSave(): void }) {
  const { t } = useLang();
  const copy = (ru: string, en: string) => t({ ru, en });
  return (
    <footer className="df-bottombar">
      <div className="df-history">
        <button className="df-action" disabled={!f.ready || f.busy || !f.historyPosition.undo} onClick={() => void f.stepHistory(-1)}><ArrowArcLeftIcon aria-hidden="true" weight="bold" />{copy('Отменить', 'Undo')}</button>
        <button className="df-action" disabled={!f.ready || f.busy || !f.historyPosition.redo} onClick={() => void f.stepHistory(1)}><ArrowArcRightIcon aria-hidden="true" weight="bold" />{copy('Повторить', 'Redo')}</button>
        <button className="df-action" disabled={!f.ready || f.busy} onClick={() => void f.show(f.hero)}><ArrowCounterClockwiseIcon aria-hidden="true" weight="bold" />{copy('Сбросить', 'Reset')}</button>
      </div>
      <p className="df-status" role="status">{f.busy ? copy('Загрузка…', 'Loading…') : status}</p>
      <div className="df-build-actions">
        <button className="df-action" disabled={!f.ready || f.busy} onClick={onRandomize}><ShuffleIcon aria-hidden="true" weight="bold" />{copy('Случайная', 'Randomize')}</button>
        <button className="df-action" disabled={!f.ready || f.busy} onClick={() => onShare()}><LinkSimpleIcon aria-hidden="true" weight="bold" />{copy('Поделиться', 'Share')}</button>
        <button className="df-primary df-action" disabled={!f.ready || f.busy} onClick={onSave}><FloppyDiskIcon aria-hidden="true" weight="fill" />{copy('Сохранить', 'Save')}</button>
      </div>
      <details className="df-credits">
        <summary aria-label={copy('Авторы и права', 'Credits')}><InfoIcon aria-hidden="true" weight="bold" /></summary>
        <div><p>{copy('Игровые ресурсы принадлежат Valve.', 'Game assets belong to Valve.')}</p>
          <a href="https://github.com/justkiddingxd/dota-loadout">dota-loadout</a> · <a href={licenseUrl}>MIT</a> · <a href={noticeUrl}>NOTICE</a></div>
      </details>
    </footer>
  );
}
