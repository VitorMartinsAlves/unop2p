import {useCallback,useId,useLayoutEffect,useRef,useState,type ReactNode} from 'react';
import {ChevronLeft,ChevronRight} from 'lucide-react';

type Props={identity:ReactNode;cards:ReactNode;actions?:ReactNode;canPlay:boolean;hint:string};

export default function HandTray({identity,cards,actions,canPlay,hint}:Props){
  const viewport=useRef<HTMLDivElement>(null);
  const track=useRef<HTMLDivElement>(null);
  const cardsId=useId();
  const [scroll,setScroll]=useState({previous:false,next:false});

  const updateScroll=useCallback(()=>{
    const element=viewport.current;
    if(!element)return;
    const previous=element.scrollLeft>1;
    const next=element.scrollLeft+element.clientWidth<element.scrollWidth-1;
    setScroll(current=>current.previous===previous&&current.next===next?current:{previous,next});
  },[]);

  useLayoutEffect(()=>{
    if(!viewport.current||!track.current)return;
    updateScroll();
    const observer=new ResizeObserver(updateScroll);
    observer.observe(viewport.current);
    observer.observe(track.current);
    return ()=>observer.disconnect();
  },[updateScroll]);

  function scrollHand(direction:-1|1){
    const element=viewport.current;
    if(!element||(direction<0?!scroll.previous:!scroll.next))return;
    const reduceMotion=matchMedia('(prefers-reduced-motion: reduce)').matches;
    element.scrollBy({left:direction*element.clientWidth*.78,behavior:reduceMotion?'instant':'smooth'});
  }

  return (
    <section className={`hand-area${canPlay?' your-turn':''}`} aria-label="Sua mão">
      <div className="hand-toolbar">
        {identity}
        {(scroll.previous||scroll.next)&&<div className="hand-navigation">
          <button className="icon-button" aria-label="Cartas anteriores" aria-controls={cardsId} aria-disabled={!scroll.previous} onClick={()=>scrollHand(-1)}><ChevronLeft size={20} aria-hidden="true"/></button>
          <button className="icon-button" aria-label="Próximas cartas" aria-controls={cardsId} aria-disabled={!scroll.next} onClick={()=>scrollHand(1)}><ChevronRight size={20} aria-hidden="true"/></button>
        </div>}
      </div>
      <div className="hand-cards" id={cardsId} ref={viewport} onScroll={updateScroll} aria-label="Suas cartas" role="group">
        <div className="hand-track" ref={track}>{cards}</div>
      </div>
      <div className="hand-dock">
        <div className="hand-dock-inner">
          <p className="hand-hint">{hint}</p>
          {actions&&<div className="hand-actions">{actions}</div>}
        </div>
      </div>
    </section>
  );
}
