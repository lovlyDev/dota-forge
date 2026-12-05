import type { ComponentProps } from 'react';
type Props = ComponentProps<'button'>;
export function ItemCard(props: Props) {
  return <button type="button" className="df-gear" {...props}/>;
}
export function SetCard(props: Props) {
  return <ItemCard className="df-gear df-set-card" {...props}/>;
}
export function HeroCard(props: Props) {
  return <button className="df-portrait" {...props}/>;
}
export function EquipmentSlot(props: Props) {
  return <button type="button" {...props}/>;
}
