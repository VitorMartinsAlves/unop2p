import type {Card as CardType,Color} from '../game/types';
export const symbols:Record<string,string>={skip:'⊘',reverse:'⇄',draw2:'+2',wild:'✦',draw4:'+4'};
const colors:Record<Color,string>={red:'#c93950',yellow:'#e4ad38',green:'#16845f',blue:'#386ec7'};
const marks:Record<Color,string>={red:'◆',yellow:'●',green:'▲',blue:'■'};
const cardNames:Record<string,string>={skip:'Bloqueio',reverse:'Inversão',draw2:'Comprar duas',wild:'Coringa',draw4:'Coringa comprar quatro'};
const names:Record<Color,string>={red:'Vermelho',yellow:'Amarelo',green:'Verde',blue:'Azul'};
export default function Card({card,back=false,onClick,disabled=false,selected=false,style}:{card?:CardType;back?:boolean;onClick?:()=>void;disabled?:boolean;selected?:boolean;style?:React.CSSProperties}){
  const wild=card?.color===null;
  const label=back?'✦':String(card?.value??'');
  const symbol=back?'✦':symbols[label]??label;
  const mark=card?.color?marks[card.color]:'✦';
  return <button type="button" className={'game-card '+(back?'back ':'')+(wild?'wild ':'')+(selected?'selected ':'')} style={{...style,'--card-color':back?'#172b31':wild?'#172531':colors[card?.color??'red']} as React.CSSProperties} onClick={onClick} disabled={disabled||!onClick} aria-label={back?(onClick?'Comprar carta':'Carta virada para baixo'):'Carta '+(cardNames[label]??label)+(card?.color?', '+names[card.color]:'')} title={back?undefined:card?.color?names[card.color]: 'Coringa'}>
    <span className="card-corner">{!back&&<>{symbol}<small>{mark}</small></>}</span>
    <span className="card-oval"><span className="card-symbol">{back?<span className="card-logo">✦</span>:symbol}</span></span>
    <span className="card-corner corner-bottom">{!back&&<>{symbol}<small>{mark}</small></>}</span>
  </button>
}
