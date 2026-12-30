import {Smile} from 'lucide-react';
import {REACTIONS,type Emoji} from '../game/roomOptions';

export default function EmoteMenu({onReact}:{onReact:(emoji:Emoji)=>void}){
  return <details className="emote-menu">
    <summary className="icon-button" aria-label="Reagir com emoji"><Smile size={18} aria-hidden="true"/></summary>
    <div className="emote-options">
      {REACTIONS.map(({emoji,label})=><button key={emoji} className="icon-button" aria-label={label} onClick={e=>{
        const menu=e.currentTarget.closest('details');
        if(menu){menu.open=false;menu.querySelector('summary')?.focus();}
        onReact(emoji);
      }}>{emoji}</button>)}
    </div>
  </details>;
}
