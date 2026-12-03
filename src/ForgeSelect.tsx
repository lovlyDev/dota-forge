import { Children, isValidElement, useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { CaretDownIcon } from '@phosphor-icons/react/dist/csr/CaretDown';
import { CheckIcon } from '@phosphor-icons/react/dist/csr/Check';
import type { Icon } from '@phosphor-icons/react';

type OptionProps = { value: string | number; children: ReactNode; disabled?: boolean };
type Props = {
  value: string | number;
  children: ReactNode;
  onChange(event: { target: { value: string } }): void;
  disabled?: boolean;
  className?: string;
  icon?: Icon;
  'aria-label': string;
};

export function ForgeSelect({ value, children, onChange, disabled, className = '', icon: Glyph, 'aria-label': label }: Props) {
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const popup = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const options = Children.toArray(children).flatMap(node => isValidElement<OptionProps>(node) && node.type === 'option' ? [node.props] : []);
  const current = options.findIndex(item => String(item.value) === String(value));
  const buttons = () => [...(popup.current?.querySelectorAll<HTMLButtonElement>('button:not(:disabled)') ?? [])];

  function close(focus = false) {
    if (popup.current?.matches(':popover-open')) popup.current.hidePopover();
    if (focus) trigger.current?.focus();
  }

  function show(last = false) {
    const rect = trigger.current?.getBoundingClientRect();
    const box = popup.current;
    if (!rect || !box || disabled) return;
    if (box.matches(':popover-open')) { close(); return; }
    const above = innerHeight - rect.bottom < 190 && rect.top > innerHeight - rect.bottom;
    const width = Math.min(innerWidth - 16, Math.max(rect.width, 176));
    box.style.left = Math.max(8, Math.min(rect.left, innerWidth - width - 8)) + 'px';
    box.style.width = width + 'px';
    box.style.top = above ? 'auto' : rect.bottom + 5 + 'px';
    box.style.bottom = above ? innerHeight - rect.top + 5 + 'px' : 'auto';
    box.style.maxHeight = Math.min(290, (above ? rect.top : innerHeight - rect.bottom) - 12) + 'px';
    box.dataset.above = String(above);
    box.showPopover();
    const eligible = buttons();
    const active = eligible.find(btn => btn.getAttribute('aria-selected') === 'true');
    (active ?? eligible[last ? eligible.length - 1 : 0])?.focus();
  }

  function pick(item: OptionProps) {
    close(true);
    onChange({ target: { value: String(item.value) } });
  }

  function navigate(event: KeyboardEvent) {
    if (event.key === 'Escape' || event.key === 'Tab') {
      if (event.key === 'Escape') event.preventDefault();
      close(event.key === 'Escape');
      return;
    }
    const choices = buttons();
    if (!choices.length) return;
    const index = choices.indexOf(document.activeElement as HTMLButtonElement);
    const last = choices.length - 1;
    const next = event.key === 'ArrowDown' ? Math.min(last, index + 1)
      : event.key === 'ArrowUp' ? Math.max(0, index - 1)
      : event.key === 'Home' ? 0 : event.key === 'End' ? last : -1;
    if (next >= 0) { event.preventDefault(); choices[next]?.focus(); }
    else if (event.key.length === 1 && event.key !== ' ' && !event.ctrlKey && !event.metaKey) {
      const match = [...choices.slice(index + 1), ...choices.slice(0, index + 1)]
        .find(button => button.textContent?.trim().toLowerCase().startsWith(event.key.toLowerCase()));
      if (match) { event.preventDefault(); match.focus(); }
    }
  }

  return <div className={'df-select ' + className}>
    <button ref={trigger} type="button" className="df-select-trigger" role="combobox" aria-label={label}
      aria-haspopup="listbox" aria-expanded={open} aria-controls={id} disabled={disabled}
      onClick={() => show()} onKeyDown={event => {
        if (event.key === 'ArrowDown' || event.key === 'ArrowUp') { event.preventDefault(); show(event.key === 'ArrowUp'); }
      }}>
      {Glyph && <Glyph aria-hidden="true" weight="duotone" />}
      <span>{options[current]?.children ?? options[0]?.children ?? label}</span><CaretDownIcon className="df-select-caret" aria-hidden="true" weight="bold" />
    </button>
    <div ref={popup} id={id} className="df-select-menu" popover="auto" role="listbox" aria-label={label}
      onToggle={event => setOpen(event.currentTarget.matches(':popover-open'))} onKeyDown={navigate}>
      {options.map((item, index) => <button key={String(item.value)} type="button" role="option"
        aria-selected={index === current} disabled={item.disabled} onClick={() => pick(item)}>
        <span>{item.children}</span>{index === current && <CheckIcon weight="bold" aria-hidden="true" />}
      </button>)}
    </div>
  </div>;
}
