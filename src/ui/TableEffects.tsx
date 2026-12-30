import {useEffect,useLayoutEffect,useRef,useState,type ReactNode} from 'react';
import {motion,useReducedMotion} from 'motion/react';
import type {Card as CardType,GameView} from '../game/types';
import {ROUND_START} from '../game/engine';
import type {AvatarReaction} from './Avatar';
import Card from './Card';
import {IMPACT_TIME,type Impact} from './DiscardImpact';
import {newSpecial,readTableAction} from './specialEvents';

export const PLAY_TIME=380;
const DRAW_TIME=320;
type Reactions=Partial<Record<string,AvatarReaction>>;
type Pose={x:number;y:number;width:number;height:number;angle:number};
type Flight={id:number;from:Pose;to:Pose;face?:CardType;flip:boolean;delay:number;duration:number;cover?:CardType};
type Snapshot={state:GameView;viewer:string;opponents:Map<string,Pose>;hand:Map<string,Pose>};

function measure(element:HTMLElement|null,angle=0):Pose|undefined{
  if(!element?.offsetWidth)return;
  const rect=element.getBoundingClientRect();
  return {x:rect.x+rect.width/2,y:rect.y+rect.height/2,width:element.offsetWidth,height:element.offsetHeight,angle};
}

function angleOf(element:HTMLElement,property:string){
  return parseFloat(getComputedStyle(element).getPropertyValue(property))||0;
}

function cardPositions(table:HTMLElement){
  const opponents=new Map<string,Pose>();
  table.querySelectorAll<HTMLElement>('[data-opponent]').forEach(seat=>{
    const slot=seat.querySelector<HTMLElement>('.opponent-card:last-child');
    const pose=slot&&measure(slot.querySelector('.game-card'),angleOf(seat,'--seat-angle')+angleOf(slot,'--fan'));
    if(seat.dataset.opponent&&pose)opponents.set(seat.dataset.opponent,pose);
  });
  const hand=new Map<string,Pose>();
  table.querySelectorAll<HTMLElement>('[data-card-id]').forEach(slot=>{
    const pose=measure(slot.querySelector('.game-card'),angleOf(slot,'--fan'));
    if(slot.dataset.cardId&&pose)hand.set(slot.dataset.cardId,pose);
  });
  return {opponents,hand};
}

export default function TableEffects({state,viewer,enabled,children}:{state:GameView;viewer:string;enabled:boolean;children:(reactions:Reactions,impact:Impact|null)=>ReactNode}){
  const anchor=useRef<HTMLDivElement>(null);
  const previous=useRef<Snapshot|null>(null);
  const sequence=useRef(0);
  const reduced=useReducedMotion();
  const [flights,setFlights]=useState<Flight[]>([]);
  const [reactions,setReactions]=useState<Reactions>({});
  const [impact,setImpact]=useState<Impact|null>(null);
  const reactionTimer=useRef<number|undefined>(undefined);

  useEffect(()=>{
    const refreshPositions=()=>{
      const table=anchor.current?.closest<HTMLElement>('[data-table]');
      if(table&&previous.current)previous.current={...previous.current,...cardPositions(table)};
      setFlights(current=>current.length?[]:current);
    };
    window.addEventListener('resize',refreshPositions);
    window.addEventListener('scroll',refreshPositions,true);
    return ()=>{
      window.removeEventListener('resize',refreshPositions);
      window.removeEventListener('scroll',refreshPositions,true);
      window.clearTimeout(reactionTimer.current);
    };
  },[]);

  useLayoutEffect(()=>{
    const table=anchor.current?.closest<HTMLElement>('[data-table]');
    if(!table)return;
    const deck=measure(table.querySelector('[data-deck] .game-card'));
    const discard=measure(table.querySelector('[data-discard]'));
    if(!deck||!discard)return;
    const {opponents,hand}=cardPositions(table);
    const old=previous.current;
    previous.current={state,viewer,opponents,hand};
    const newRound=state.lastAction===ROUND_START&&old?.state.discard.id!==state.discard.id;
    if(old?.state.discard.id!==state.discard.id){
      const kind=newRound?null:newSpecial(old?.state.discard??null,state.discard);
      setImpact(kind&&!reduced?{cardId:state.discard.id,kind,color:state.activeColor,direction:state.direction}:null);
    }
    if(reduced)setImpact(null);
    if(!enabled||reduced)setFlights(current=>current.length?[]:current);
    if(!enabled||old&&old.viewer!==viewer){
      window.clearTimeout(reactionTimer.current);
      setReactions(current=>Object.keys(current).length?{}:current);
      setFlights(current=>current.length?[]:current);
      return;
    }
    if(old?.state===state)return;

    const next:Flight[]=[];
    const feedback:Reactions={};
    const launch=(from:Pose|undefined,to:Pose|undefined,options:Omit<Flight,'id'|'from'|'to'>)=>{
      if(!reduced&&from&&to)next.push({id:++sequence.current,from,to,...options});
    };
    const react=(id:string,kind:AvatarReaction['kind'],delay=0,badge?:string)=>{
      feedback[id]={key:++sequence.current,kind,delay:reduced?0:delay,badge};
    };
    if(!old||newRound){
      state.hand.slice(0,7).forEach((card,index)=>launch(deck,hand.get(card.id),{duration:DRAW_TIME,delay:index*34,face:card,flip:true}));
    }else{
      const action=readTableAction(old.state,state);
      if(action.actor){
        const local=action.actor===viewer;
        const from=local?old.hand.get(state.discard.id):opponents.get(action.actor)??old.opponents.get(action.actor);
        launch(from,discard,{duration:PLAY_TIME,delay:0,face:state.discard,flip:!local,cover:old.state.discard});
        react(action.actor,action.special?'special':'play');
        if(action.target&&action.target!==action.actor){
          const amount=state.pendingDraw||(action.special==='draw2'?2:4);
          react(action.target,action.special==='skip'?'blocked':'penalty',PLAY_TIME-80,action.special==='skip'?'⊘':`+${amount}`);
        }
      }

      const oldIds=new Set(old.state.hand.map(card=>card.id));
      const drawn=state.hand.filter(card=>!oldIds.has(card.id));
      for(const draw of action.draws){
        const delay=action.actor?150:0;
        const cards=Math.min(draw.count,6);
        for(let index=0;index<cards;index++){
          const face=draw.id===viewer?drawn[index]:undefined;
          const to=face?hand.get(face.id):opponents.get(draw.id);
          launch(deck,to,{duration:DRAW_TIME,delay:delay+index*42,face,flip:!!face});
        }
        react(draw.id,draw.penalty?'penalty':'draw',delay+DRAW_TIME-45,`+${draw.count}`);
      }
    }

    if(next.length)setFlights(current=>[...current,...next].slice(-18));
    if(Object.keys(feedback).length){
      setReactions(current=>({...current,...feedback}));
      window.clearTimeout(reactionTimer.current);
      reactionTimer.current=window.setTimeout(()=>setReactions({}),1150);
    }
  },[state,viewer,enabled,reduced]);

  const cover=flights.find(flight=>flight.cover&&flight.face?.id===state.discard.id);
  const landedImpact=enabled&&!reduced&&!cover&&impact?.cardId===state.discard.id?impact:null;
  useEffect(()=>{
    if(!landedImpact)return;
    const timeout=window.setTimeout(()=>setImpact(current=>current===landedImpact?null:current),IMPACT_TIME);
    return ()=>window.clearTimeout(timeout);
  },[landedImpact]);

  return <>
    {children(reactions,landedImpact)}
    <div ref={anchor} className="motion-layer" aria-hidden="true">
      {cover&&<div className="flying-card" style={{left:cover.to.x-cover.to.width/2,top:cover.to.y-cover.to.height/2,width:cover.to.width,height:cover.to.height}}><Card card={cover.cover}/></div>}
      {flights.map(flight=><FlyingCard key={flight.id} flight={flight} onComplete={()=>setFlights(current=>current.filter(item=>item.id!==flight.id))}/>)}
    </div>
  </>;
}

function FlyingCard({flight,onComplete}:{flight:Flight;onComplete:()=>void}){
  const {from,to,face,flip,delay,duration}=flight;
  const dx=to.x-from.x,dy=to.y-from.y;
  const width=Math.max(from.width,to.width),height=Math.max(from.height,to.height);
  const startScale=from.width/width;
  const endScale=to.width/width;
  const isPlay=!!flight.cover;
  const reversal=isPlay&&face?.value==='reverse';
  const penalty=isPlay&&(face?.value==='draw2'||face?.value==='draw4');
  const arc=Math.min(reversal?42:30,Math.hypot(dx,dy)*.14);
  const swing=(dx<0?-1:1)*(reversal?28:10);
  const apexScale=isPlay?endScale*(penalty?1.16:1.05):(.34*startScale+.66*endScale)*1.04;
  const transition={duration:duration/1000,delay:delay/1000};
  return (
    <motion.div className="flying-card" data-flight={isPlay?'play':'draw'} style={{left:from.x-width/2,top:from.y-height/2,width,height}}
      initial={{x:0,y:0,rotate:from.angle,scale:startScale,opacity:0}}
      animate={{
        x:[0,dx*.67,dx],
        y:[0,dy*.64-arc,dy],
        rotate:[from.angle,to.angle+swing,to.angle],
        scale:[startScale,apexScale,endScale],
        opacity:[0,1,1,isPlay?1:0],
      }}
      transition={{...transition,times:[0,.61,1],ease:[.2,.65,.28,1],opacity:{...transition,times:[0,.12,.86,1]}}}
      onAnimationComplete={onComplete}>
      {flip?<motion.div className="flight-flip" initial={{rotateY:0}} animate={{rotateY:180}} transition={{...transition,delay:transition.delay+.07,duration:transition.duration-.11}}>
        <div className="flight-back"><Card back/></div>
        <div className="flight-front"><Card card={face}/></div>
      </motion.div>:<Card card={face} back={!face}/>}
    </motion.div>
  );
}
