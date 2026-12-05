import type { ComponentProps } from 'react';
import { MagnifyingGlassIcon } from '@phosphor-icons/react/dist/csr/MagnifyingGlass';

type ButtonProps = ComponentProps<'button'>;
type InputProps = ComponentProps<'input'>;
export function Button({className = '', ...props}: ButtonProps) {
  return <button type="button" className={'df-action ' + className} {...props}/>;
}
export function Tab({children, ...props}: ButtonProps) {
  return <button type="button" className="p-key" {...props}><span>{children}</span></button>;
}
export function IconButton(props: ButtonProps) {
  return <button type="button" className="df-icon" title={props['aria-label']} {...props}/>;
}
export function Search(props: InputProps) {
  return <label className="p-search"><MagnifyingGlassIcon aria-hidden="true"/><input type="search" {...props}/></label>;
}
export function Checkbox({children, ...props}: InputProps) {
  return <label className="p-checkbox"><input type="checkbox" {...props}/>{children}</label>;
}
export function Radio({children, ...props}: InputProps) {
  return <label className="p-radio"><input type="radio" {...props}/>{children}</label>;
}
export function Switch({children, ...props}: InputProps) {
  return <label className="p-switch"><input type="checkbox" role="switch" {...props}/>{children}</label>;
}
export function Input({className = '', ...props}: InputProps) {
  return <input className={'p-input ' + className} {...props}/>;
}
export function ScrollArea({className = '', ...props}: ComponentProps<'div'>) {
  return <div className={'df-scroll ' + className} {...props}/>;
}
export function Tabs({className = '', ...props}: ComponentProps<'div'>) {
  return <div className={'df-switch ' + className} role="group" {...props}/>;
}
export function Separator(props: ComponentProps<'hr'>) {
  return <hr className="df-separator" {...props}/>;
}
export function Slider(props: InputProps) {
  return <input className="p-slider" type="range" {...props}/>;
}
