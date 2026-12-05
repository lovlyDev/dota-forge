import type { ReactNode } from 'react';
export function SectionHeading({title,count,subtitle,action}:{title:string;count?:ReactNode;subtitle?:string;action?:ReactNode}) {
  return <header className="df-pane-head">
    <div className="p-section-title"><h2>{title}</h2>{subtitle && <span>{subtitle}</span>}</div>
    {count !== undefined && <small className="p-count">{count}</small>}{action}
  </header>;
}
