import { useLayoutEffect, useState } from 'react';

/** Retain the last surface for its short exit transition, without retaining its input handlers. */
export function useExitContent<T>(value:T|undefined) {
  const [last,setLast]=useState(value);
  useLayoutEffect(()=>{
    if (value !== undefined) { setLast(value); return; }
    const timer=setTimeout(()=>setLast(undefined),120);
    return ()=>clearTimeout(timer);
  },[value]);
  return value ?? last;
}
