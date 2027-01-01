import {useCallback,useEffect,useRef,useState} from 'react';
import type {Emoji} from '../game/roomOptions';

export type Emotes=Partial<Record<string,{value:Emoji;key:number}>>;

export function useEmotes(){
  const [emotes,setEmotes]=useState<Emotes>({});
  const timers=useRef(new Map<string,number>());
  const sequence=useRef(0);
  useEffect(()=>{
    const active=timers.current;
    return ()=>active.forEach(timer=>window.clearTimeout(timer));
  },[]);

  const show=useCallback((playerId:string,value:Emoji)=>{
    window.clearTimeout(timers.current.get(playerId));
    const key=++sequence.current;
    setEmotes(current=>({...current,[playerId]:{value,key}}));
    timers.current.set(playerId,window.setTimeout(()=>{
      timers.current.delete(playerId);
      setEmotes(current=>{
        const remaining={...current};
        delete remaining[playerId];
        return remaining;
      });
    },1600));
  },[]);

  function clear(){
    timers.current.forEach(timer=>window.clearTimeout(timer));
    timers.current.clear();
    setEmotes({});
  }

  return {emotes,show,clear};
}
