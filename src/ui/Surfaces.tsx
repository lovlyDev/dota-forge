import { useId, useLayoutEffect, useRef, type ComponentProps, type ReactNode, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import { IconButton } from './Controls';

export function Panel(props: ComponentProps<'aside'>) {
  return <aside {...props}/>;
}
export function PanelHeader(props: ComponentProps<'header'>) {
  return <header className="df-pane-head" {...props}/>;
}
export function Dialog(props: ComponentProps<'dialog'>) {
  return <dialog className="df-dialog" closedby="any" {...props}/>;
}

/** The measured surface stays inside the viewport with wrapped or translated text. */
function useViewportPosition(ref:RefObject<HTMLDivElement|null>, x:unknown, y:unknown, content:unknown) {
  useLayoutEffect(()=>{
    const el=ref.current;
    if (!el || typeof x!=='number' || typeof y!=='number') return;
    function fit() {
      if (!el || typeof x!=='number' || typeof y!=='number') return;
      el.style.left=Math.max(4,Math.min(x,innerWidth-el.offsetWidth-4))+'px';
      el.style.top=Math.max(4,Math.min(y,innerHeight-el.offsetHeight-4))+'px';
    }
    fit();
    window.addEventListener('resize',fit);
    return ()=>window.removeEventListener('resize',fit);
  },[ref,x,y,content]);
}
export function Tooltip({inline,...props}: ComponentProps<'div'> & {inline?:boolean}) {
  const ref=useRef<HTMLDivElement>(null);
  useViewportPosition(ref,props.style?.left,props.style?.top,props.children);
  const surface=<div ref={ref} role="tooltip" className="df-tooltip" {...props}/>;
  return inline ? surface : createPortal(surface,document.querySelector('.df-shell') ?? document.body);
}
export function ContextMenu({ref,...props}: ComponentProps<'div'> & {ref:RefObject<HTMLDivElement|null>}) {
  useViewportPosition(ref,props.style?.left,props.style?.top,props.children);
  return <div ref={ref} role="menu" className="df-context" onKeyDown={event => {
    const buttons = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('button:not(:disabled)'));
    const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      buttons[(index + (event.key === 'ArrowDown' ? 1 : -1) + buttons.length) % buttons.length]?.focus();
    }
  }} {...props}/>;
}
export function LoadingIndicator(props: ComponentProps<'p'>) {
  return <p className="p-loading" {...props}/>;
}
export function Skeleton() {
  return <span className="df-skeleton" aria-hidden="true"/>;
}
export function Toast({children}: {children: ReactNode}) {
  return <p className="df-status" role="status">{children}</p>;
}
export function Popover({label, icon, children}: {label: string; icon: ReactNode; children: ReactNode}) {
  const id = useId();
  const panel = useRef<HTMLDivElement>(null);
  return <>
    <IconButton aria-label={label} popoverTarget={id} onClick={event => {
      if (!panel.current) return;
      const rect = event.currentTarget.getBoundingClientRect();
      const above = innerHeight - rect.bottom < 240 && rect.top > innerHeight - rect.bottom;
      const width = Math.min(256, innerWidth - 16);
      panel.current.style.width = width + 'px';
      panel.current.style.left = Math.max(8, Math.min(rect.right - width, innerWidth - width - 8)) + 'px';
      panel.current.style.top = above ? 'auto' : rect.bottom + 6 + 'px';
      panel.current.style.bottom = above ? innerHeight - rect.top + 6 + 'px' : 'auto';
      panel.current.style.maxHeight = (above ? rect.top : innerHeight - rect.bottom) - 14 + 'px';
      panel.current.dataset.above = String(above);
    }}>{icon}</IconButton>
    <div ref={panel} id={id} className="p-options" popover="auto" role="group" aria-label={label}>{children}</div>
  </>;
}
