import { useEffect, useState } from 'react';

type Entry = {key:string; scope:string; image:string};
const updates=new EventTarget();
let database: Promise<IDBDatabase> | undefined;
function openDatabase() {
  database ??= new Promise<IDBDatabase>((resolve,reject) => {
    const request = indexedDB.open('forge-portraits',1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore('pictures',{keyPath:'key'}).createIndex('scope','scope');
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  return database;
}

export async function cachePortrait(scope:string,key:string,image:string) {
  try {
    const db = await openDatabase();
    await new Promise<void>((resolve,reject)=>{
      const tx = db.transaction('pictures','readwrite');
      tx.objectStore('pictures').put({scope,key,image});
      tx.oncomplete = () => resolve();
      tx.onabort = () => reject(tx.error);
    });
    updates.dispatchEvent(new CustomEvent<Entry>('stored',{detail:{scope,key,image}}));
  } catch { /* The catalog still has real item images when storage is unavailable. */ }
}

export function usePortraits(scope:string|undefined) {
  const [images,setImages] = useState<Record<string,string>>({});
  useEffect(()=>{
    let current=true;
    setImages({});
    function receive(event:Event) {
      const row=(event as CustomEvent<Entry>).detail;
      if (row.scope===scope) setImages(previous=>({...previous,[row.key]:row.image}));
    }
    updates.addEventListener('stored',receive);
    if (scope) void openDatabase().then(db=>{
      if (!current) return;
      const request=db.transaction('pictures').objectStore('pictures').index('scope').getAll(scope);
      request.onsuccess=()=>{
        if (current) setImages(previous=>({...Object.fromEntries((request.result as Entry[]).map(row=>[row.key,row.image])),...previous}));
      };
    }).catch(()=>{});
    return ()=>{current=false;updates.removeEventListener('stored',receive);};
  },[scope]);
  return [images,setImages] as const;
}
