import {useEffect,useRef,useState} from 'react';
import type {BarSceneHandle,SceneQuality} from './bar/renderer';
import type {SpatialActions,SpatialState} from './bar/spatialTypes';
export type VisualQuality='auto'|SceneQuality|'off';
type Props={quality:VisualQuality;playing:boolean;hue:string;eventKey:string;spatial:SpatialState|null;actions:SpatialActions};
export default function BarScene(props:Props){
  const {quality,playing,hue,eventKey,spatial}=props;
  const mount=useRef<HTMLDivElement>(null),handle=useRef<BarSceneHandle|null>(null);
  const latest=useRef(props);
  const [status,setStatus]=useState('loading'),[models,setModels]=useState(false);
  const [reduced,setReduced]=useState(()=>window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  useEffect(()=>{const media=window.matchMedia('(prefers-reduced-motion: reduce)');const update=()=>setReduced(media.matches);media.addEventListener('change',update);return()=>media.removeEventListener('change',update);},[]);
  useEffect(()=>{latest.current=props;handle.current?.update(playing,hue,eventKey,spatial);},[props,playing,hue,eventKey,spatial]);
  useEffect(()=>{
    if(quality==='off'||!mount.current)return;
    let cancelled=false;let instance:BarSceneHandle|null=null;
    const element=mount.current;setStatus('loading');setModels(false);
    const actual=quality==='auto'?(window.innerWidth<=600||(navigator.hardwareConcurrency||4)<=4?'low':window.innerWidth<=1100?'medium':'high'):quality;
    const failed=()=>{if(!cancelled){setStatus('fallback');queueMicrotask(()=>{instance?.dispose();instance=null;handle.current=null;});}};
    import('./bar/renderer').then(({createBarScene})=>{
      if(cancelled)return;
      try{instance=createBarScene(element,{...latest.current,quality:actual,reduced,adaptive:quality==='auto',actions:()=>latest.current.actions,onFailure:failed,onModels:()=>{if(!cancelled)setModels(true);},onReady:()=>{if(!cancelled)setStatus('ready');}});handle.current=instance;}catch{failed();}
    }).catch(failed);
    return()=>{cancelled=true;instance?.dispose();instance=null;handle.current=null;};
  },[quality,reduced]);
  const effective=quality==='off'?'off':status==='ready'&&playing&&!models?'loading':status;
  return <div className={'bar-scene '+(playing?'bar-scene--game':'bar-scene--home')} data-scene-status={effective} data-models-ready={models?'true':'false'} aria-hidden="true"><div ref={mount} className="bar-scene-mount"/></div>;
}
