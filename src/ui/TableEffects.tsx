import {useLayoutEffect,useRef,useState} from 'react';
import {motion,useReducedMotion} from 'motion/react';
import type {Card as CardType,GameView} from '../game/types';
import Card from './Card';

type Flight={id:number;from:DOMRect;to:DOMRect;card?:CardType;delay:number;kind:'play'|'draw'};
type Snapshot={state:GameView;viewer:string;deck:DOMRect;discard:DOMRect;opponent:DOMRect;hand:Map<string,DOMRect>};
export default function TableEffects({state,viewer,enabled}:{state:GameView;viewer:string;enabled:boolean}){
  const anchor=useRef<HTMLDivElement>(null);
  const previous=useRef<Snapshot|null>(null);
  const sequence=useRef(0);
  const reduced=useReducedMotion();
  const [flights,setFlights]=useState<Flight[]>([]);
  useLayoutEffect(()=>{
    const table=anchor.current?.closest('[data-table]');
    if(!table)return;
    const deck=table.querySelector('[data-deck] .game-card')?.getBoundingClientRect();
    const discard=table.querySelector('[data-discard] .game-card')?.getBoundingClientRect();
    const opponent=table.querySelector('[data-opponent]')?.getBoundingClientRect();
    if(!deck||!discard||!opponent)return;
    const hand=new Map<string,DOMRect>();
    table.querySelectorAll<HTMLElement>('[data-card-id]').forEach(el=>{
      const id=el.dataset.cardId;
      if(id&&state.hand.some(card=>card.id===id)) hand.set(id,el.querySelector('.game-card')?.getBoundingClientRect()??el.getBoundingClientRect());
    });
    const old=previous.current;
    previous.current={state,viewer,deck,discard,opponent,hand};
    if(!enabled||reduced){setFlights(current=>current.length?[]:current);return;}
    const next:Flight[]=[];
    const add=(from:DOMRect,to:DOMRect,kind:Flight['kind'],card?:CardType,delay=0)=>{
      if(from.width&&to.width)next.push({id:++sequence.current,from,to,card,delay,kind});
    };
    if(!old||old.viewer!==viewer){
      state.hand.slice(0,7).forEach((card,i)=>{const to=hand.get(card.id);if(to)add(deck,to,'draw',undefined,i*.055);});
    }else{
      if(old.state.discard.id!==state.discard.id){
        add(old.hand.get(state.discard.id)??old.opponent,discard,'play',state.discard);
      }
      const oldIds=new Set(old.state.hand.map(card=>card.id));
      state.hand.filter(card=>!oldIds.has(card.id)).slice(0,6).forEach((card,i)=>{const to=hand.get(card.id);if(to)add(deck,to,'draw',card,i*.07);});
      const theirCount=(s:GameView)=>s.players.filter(p=>p.id!==viewer).reduce((sum,p)=>sum+p.count,0);
      const gained=Math.min(6,theirCount(state)-theirCount(old.state));
      for(let i=0;i<gained;i++)add(deck,opponent,'draw',undefined,i*.07);
    }
    if(next.length)setFlights(current=>[...current,...next].slice(-14));
  },[state,viewer,enabled,reduced]);
  return <div ref={anchor} className="motion-layer" aria-hidden="true">{flights.map(f=>{
    const width=f.kind==='play'?f.to.width:f.from.width;
    const height=f.kind==='play'?f.to.height:f.from.height;
    const x0=f.from.left+(f.from.width-width)/2,y0=f.from.top+(f.from.height-height)/2;
    const x1=f.to.left+(f.to.width-width)/2,y1=f.to.top+(f.to.height-height)/2;
    const dx=x1-x0,dy=y1-y0;
    return <motion.div key={f.id} className="flying-card" style={{left:x0,top:y0,width,height}}
      initial={{x:0,y:0,rotate:f.kind==='play'?-12:8,scale:.85,opacity:0}}
      animate={{x:[0,dx*.56,dx],y:[0,dy*.52-24,dy],rotate:[f.kind==='play'?-12:8,f.kind==='play'?9:-8,0],scale:[.85,1.06,f.kind==='draw'?.8:1],opacity:[0,1,1,0]}}
      transition={{duration:.57,delay:f.delay,ease:'easeInOut',opacity:{times:[0,.12,.86,1]}}}
      onAnimationComplete={()=>setFlights(current=>current.filter(item=>item.id!==f.id))}>
      <Card card={f.card} back={!f.card}/>
    </motion.div>;
  })}</div>;
}
