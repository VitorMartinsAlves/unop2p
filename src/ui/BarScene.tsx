import {useEffect,useRef,useState} from 'react';
import type {BarSceneHandle} from './bar/renderer';
export type VisualQuality='auto'|'high'|'low'|'off';
type Props={quality:VisualQuality;playing:boolean;hue:string;eventKey:string};
export default function BarScene(props:Props){
  const {quality,playing,hue,eventKey}=props;
  const mount=useRef<HTMLDivElement>(null),handle=useRef<BarSceneHandle|null>(null);
  const latest=useRef(props);
  const [status,setStatus]=useState('loading');
  const [reduced,setReduced]=useState(()=>window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  useEffect(()=>{const media=window.matchMedia('(prefers-reduced-motion: reduce)');const update=()=>setReduced(media.matches);media.addEventListener('change',update);return()=>media.removeEventListener('change',update);},[]);
  useEffect(()=>{latest.current={quality,playing,hue,eventKey};handle.current?.update(playing,hue,eventKey);},[quality,playing,hue,eventKey]);
  useEffect(()=>{
    if(quality==='off'||!mount.current)return;
    let cancelled=false;let instance:BarSceneHandle|null=null;
    const element=mount.current;
    setStatus('loading');
    const actual=quality==='auto'?(window.innerWidth<=850||(navigator.hardwareConcurrency||4)<=4?'low':'high'):quality;
    const failed=()=>{if(!cancelled){setStatus('fallback');queueMicrotask(()=>{instance?.dispose();instance=null;handle.current=null;});}};
    import('./bar/renderer').then(({createBarScene})=>{
      if(cancelled)return;
      try{instance=createBarScene(element,{...latest.current,quality:actual,reduced,onFailure:failed,onReady:()=>{if(!cancelled)setStatus('ready');}});handle.current=instance;}catch{failed();}
    }).catch(failed);
    return()=>{cancelled=true;instance?.dispose();instance=null;handle.current=null;};
  },[quality,reduced]);
  return <div className={'bar-scene '+(playing?'bar-scene--game':'bar-scene--home')} data-scene-status={quality==='off'?'off':status} aria-hidden="true"><div ref={mount} className="bar-scene-mount"/></div>;
}
