export function positionPopover(panel: HTMLElement, trigger: HTMLElement, minWidth: number, height: number, gap = 0) {
  const anchor = trigger.getBoundingClientRect();
  const margin = 8;
  const width = Math.min(innerWidth - 2 * margin, Math.max(minWidth, anchor.width));
  const below = innerHeight - anchor.bottom - gap - margin;
  const above = anchor.top - gap - margin;
  const opensAbove = below < height && above > below;
  const center = anchor.left + anchor.width / 2;
  panel.style.width = width + 'px';
  panel.style.left = Math.max(margin, Math.min(center - width / 2, innerWidth - width - margin)) + 'px';
  panel.style.top = opensAbove ? 'auto' : anchor.bottom + gap + 'px';
  panel.style.bottom = opensAbove ? innerHeight - anchor.top + gap + 'px' : 'auto';
  panel.style.maxHeight = Math.max(0, Math.min(height, opensAbove ? above : below)) + 'px';
  panel.dataset.above = String(opensAbove);
}
