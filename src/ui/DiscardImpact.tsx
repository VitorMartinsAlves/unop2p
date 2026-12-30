import type {CSSProperties} from 'react';
import type {Color} from '../game/types';
import type {SpecialKind} from './specialEvents';

export const IMPACT_TIME=520;

export type Impact={cardId:string;kind:SpecialKind;color:Color;direction:1|-1};

const marks:Record<SpecialKind,string>={draw2:'+2',draw4:'+4',skip:'⊘',reverse:'⇄',wild:'✦'};
const cardColors:Record<Color,string>={red:'var(--red-card)',yellow:'var(--yellow)',green:'var(--green-card)',blue:'var(--blue-card)'};
const prism=['var(--red-card)','var(--yellow)','var(--green-card)','var(--blue-card)'];
const corners=[[-1,-1],[1,-1],[1,1],[-1,1]];

export default function DiscardImpact({kind,color,direction}:Impact){
  const hasFragments=kind==='draw2'||kind==='draw4'||kind==='wild';
  const fragments=kind==='draw2'?corners.slice(0,2):corners;

  return (
    <div className="discard-impact" aria-hidden="true" style={{'--impact-color':cardColors[color],'--impact-spin':`${direction*82}deg`} as CSSProperties}>
      {kind==='reverse'&&<svg className="impact-arrows" viewBox="0 0 100 100" fill="none">
        <g stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" transform={direction===1?undefined:'translate(100 0) scale(-1 1)'}>
          <path d="M15 43a36 36 0 0 1 65-14m-12-1 13 2 1-13"/>
          <path d="M85 57a36 36 0 0 1-65 14m12 1-13-2-1 13"/>
        </g>
      </svg>}
      {kind==='skip'&&<div className="impact-strike"/>}
      {hasFragments&&<>
        <div className="impact-ring"/>
        {fragments.map(([x,y],index)=><i key={index} className="impact-fragment" style={{
          '--burst-x':`${x*58}px`,
          '--burst-y':`${y*45}px`,
          '--burst-turn':`${x*y*32}deg`,
          '--burst-color':kind==='draw2'?cardColors[color]:prism[index],
        } as CSSProperties}/>)}
      </>}
      <span className="impact-mark">{marks[kind]}</span>
    </div>
  );
}
