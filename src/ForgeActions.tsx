import { Button } from './ui/Controls';
import { Popover, Toast } from './ui/Surfaces';
import { useEffect, useRef } from 'react';
import { ArrowArcLeftIcon } from '@phosphor-icons/react/dist/csr/ArrowArcLeft';
import { ArrowArcRightIcon } from '@phosphor-icons/react/dist/csr/ArrowArcRight';
import { ArrowCounterClockwiseIcon } from '@phosphor-icons/react/dist/csr/ArrowCounterClockwise';
import { FloppyDiskIcon } from '@phosphor-icons/react/dist/csr/FloppyDisk';
import { InfoIcon } from '@phosphor-icons/react/dist/csr/Info';
import { LinkSimpleIcon } from '@phosphor-icons/react/dist/csr/LinkSimple';
import { ShuffleIcon } from '@phosphor-icons/react/dist/csr/Shuffle';
import { useLang } from './i18n';
import type { useForge } from './useForge';

export function ForgeActions({ f, status, onRandomize, onShare, onSave }: { f: ReturnType<typeof useForge>; status: string; onRandomize(): void; onShare(): void; onSave(): void }) {
  const { t } = useLang();
  const copy = (ru: string, en: string) => t({ ru, en });
  const bar = useRef<HTMLElement>(null);
  const shortcuts = ['Ctrl+Z','Ctrl+Shift+Z','Alt+R','Alt+J','Alt+L','Ctrl+S'];
  useEffect(() => {
    function keydown(event: KeyboardEvent) {
      if (event.repeat || document.querySelector('dialog[open], :popover-open') ||
          (event.target instanceof HTMLElement && event.target.closest('input, textarea, [contenteditable=true]'))) return;
      const key = event.code;
      let index = -1;
      if ((event.ctrlKey || event.metaKey) && !event.altKey) {
        if (key === 'KeyZ') index = event.shiftKey ? 1 : 0;
        if (key === 'KeyS') index = 5;
      } else if (event.altKey) index = ['KeyR','KeyJ','KeyL'].indexOf(key);
      if (event.altKey) index = index < 0 ? -1 : index + 2;
      if (index >= 0) { event.preventDefault(); bar.current?.querySelectorAll('button')[index]?.click(); }
    }
    window.addEventListener('keydown', keydown);
    return () => window.removeEventListener('keydown', keydown);
  }, []);
  return (
    <footer ref={bar} className="df-bottombar">
      <div className="df-history">
        <Button title={copy('Отменить', 'Undo') + ' · ' + shortcuts[0]} className="df-action" disabled={!f.ready || f.busy || !f.historyPosition.undo} onClick={() => void f.stepHistory(-1)}><ArrowArcLeftIcon aria-hidden="true" weight="bold" />{copy('Отменить', 'Undo')}</Button>
        <Button title={copy('Повторить', 'Redo') + ' · ' + shortcuts[1]} className="df-action" disabled={!f.ready || f.busy || !f.historyPosition.redo} onClick={() => void f.stepHistory(1)}><ArrowArcRightIcon aria-hidden="true" weight="bold" />{copy('Повторить', 'Redo')}</Button>
        <Button title={copy('Сбросить', 'Reset') + ' · ' + shortcuts[2]} className="df-action" disabled={!f.ready || f.busy} onClick={() => void f.show(f.hero)}><ArrowCounterClockwiseIcon aria-hidden="true" weight="bold" />{copy('Сбросить', 'Reset')}</Button>
      </div>
      <Toast>{f.busy ? copy('Загрузка…', 'Loading…') : status}</Toast>
      <div className="df-build-actions">
        <Button title={copy('Случайная сборка', 'Randomize') + ' · ' + shortcuts[3]} className="df-action" disabled={!f.ready || f.busy} onClick={onRandomize}><ShuffleIcon aria-hidden="true" weight="bold" />{copy('Случайная', 'Randomize')}</Button>
        <Button title={copy('Поделиться', 'Share') + ' · ' + shortcuts[4]} className="df-action" disabled={!f.ready || f.busy} onClick={() => onShare()}><LinkSimpleIcon aria-hidden="true" weight="bold" />{copy('Поделиться', 'Share')}</Button>
        <Button title={copy('Сохранить', 'Save') + ' · ' + shortcuts[5]} className="df-primary df-action" disabled={!f.ready || f.busy} onClick={onSave}><FloppyDiskIcon aria-hidden="true" weight="fill" />{copy('Сохранить', 'Save')}</Button>
      </div>
      <Popover label={copy('О Dota Forge', 'About Dota Forge')} icon={<InfoIcon aria-hidden="true" weight="bold" />}>
        <p>{copy('Игровые ресурсы принадлежат Valve.', 'Game assets belong to Valve.')}</p>
      </Popover>
    </footer>
  );
}
