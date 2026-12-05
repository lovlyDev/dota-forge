import { Children, Fragment, isValidElement, useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { CaretDownIcon } from '@phosphor-icons/react/dist/csr/CaretDown';
import { CheckIcon } from '@phosphor-icons/react/dist/csr/Check';
import type { Icon } from '@phosphor-icons/react';

type OptionProps = { value: string | number; children: ReactNode; disabled?: boolean; 'data-group'?: string; 'data-trigger'?: string };
type Props = {
  value: string | number;
  children: ReactNode;
  onChange(event: { target: { value: string } }): void;
  disabled?: boolean;
  className?: string;
  icon?: Icon;
  searchLabel?: string;
  'aria-label': string;
};

export function Select({ value, children, onChange, disabled, searchLabel, className = '', icon: Glyph, 'aria-label': label }: Props) {
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const popup = useRef<HTMLDivElement>(null);
  const [query,setQuery]=useState('');
  const [open, setOpen] = useState(false);
  const options = Children.toArray(children).flatMap(node => isValidElement<OptionProps>(node) && node.type === 'option' ? [node.props] : []);
  const shown=options.filter(item=>!query || (String(item.children)+' '+item.value).toLocaleLowerCase().includes(query.toLocaleLowerCase()));
  const current = options.findIndex(item => String(item.value) === String(value));
  const buttons = () => [...(popup.current?.querySelectorAll<HTMLButtonElement>('button:not(:disabled)') ?? [])];

  function close(focus = false) {
    if (popup.current?.matches(':popover-open')) popup.current.hidePopover();
    if (focus) trigger.current?.focus();
  }

  useEffect(() => {
    if (!open) return;
    const dismiss = () => close();
    const scroll = (e: Event) => { if (!popup.current?.contains(e.target as Node)) close(); };
    window.addEventListener('resize', dismiss);
    document.addEventListener('scroll', scroll, true);
    return () => {
      window.removeEventListener('resize', dismiss);
      document.removeEventListener('scroll', scroll, true);
    };
  }, [open]);

  function show(last = false) {
    const source = trigger.current;
    const rect = source?.getBoundingClientRect();
    const box = popup.current;
    if (!rect || !box || disabled) return;
    if (box.matches(':popover-open')) { close(); return; }
    const above = innerHeight - rect.bottom < 190 && rect.top > innerHeight - rect.bottom;
    const width = Math.min(innerWidth - 16, Math.max(rect.width, searchLabel ? 17 * parseFloat(getComputedStyle(document.documentElement).fontSize) : 176));
    box.style.left = Math.max(8, Math.min(rect.left, innerWidth - width - 8)) + 'px';
    box.style.width = width + 'px';
    box.style.top = above ? 'auto' : rect.bottom + 'px';
    box.style.bottom = above ? innerHeight - rect.top + 'px' : 'auto';
    box.style.maxHeight = Math.min(290, (above ? rect.top : innerHeight - rect.bottom) - 12) + 'px';
    box.dataset.above = String(above);
    setQuery('');
    box.showPopover({source: source ?? undefined});
    const eligible = buttons();
    const active = eligible.find(btn => btn.getAttribute('aria-selected') === 'true');
    (box.querySelector('input') ?? active ?? eligible[last ? eligible.length - 1 : 0])?.focus();
  }

  function pick(item: OptionProps) {
    close(true);
    onChange({ target: { value: String(item.value) } });
  }

  function navigate(event: KeyboardEvent) {
    if (event.key === 'Escape' || event.key === 'Tab') {
      if (event.key === 'Escape') {event.preventDefault(); event.stopPropagation();}
      close(event.key === 'Escape');
      return;
    }
    if (event.target instanceof HTMLInputElement && !['ArrowUp','ArrowDown'].includes(event.key)) return;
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
      aria-haspopup="listbox" aria-expanded={open} aria-controls={id} popoverTarget={id} disabled={disabled}
      onClick={event => { event.preventDefault(); show(); }} onKeyDown={event => {
        if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
          event.preventDefault();
          if (!popup.current?.matches(':popover-open')) show(event.key === 'ArrowUp');
        }
      }}>
      {Glyph && <Glyph aria-hidden="true" weight="duotone" />}
      <span>{options[current]?.['data-trigger'] ?? options[current]?.children ?? options[0]?.children ?? label}</span><CaretDownIcon className="df-select-caret" aria-hidden="true" weight="bold" />
    </button>
    <div ref={popup} id={id} className="df-select-menu" popover="auto" role="listbox" aria-label={label}
      onToggle={event => setOpen(event.currentTarget.matches(':popover-open'))} onKeyDown={navigate}>
      {searchLabel && <input type="search" className="p-option-search" aria-label={searchLabel} placeholder={searchLabel} value={query} onChange={event=>setQuery(event.target.value)}/>}
      {shown.map((item, index) => <Fragment key={String(item.value)}>
        {item['data-group'] && item['data-group'] !== shown[index-1]?.['data-group'] &&
          <div className="p-option-group" role="presentation">{item['data-group']}</div>}
        <button type="button" role="option"
        aria-selected={item === options[current]} disabled={item.disabled} onClick={() => pick(item)}>
        <span>{item.children}</span>{item === options[current] && <CheckIcon weight="bold" aria-hidden="true" />}
      </button></Fragment>)}
    </div>
  </div>;
}
