import {botAction} from './bot';
import {COLORS,legalPlay} from './engine';
import type {BotStyle} from './practiceRooms';
import type {Action,Game} from './types';
import type {Emoji} from './roomOptions';

export function practiceDecision(game:Game,style:BotStyle,rng=Math.random):{action:Action;delay:number}{
  const player=game.players[game.turn];
  const options=player.hand.filter(card=>legalPlay(game,card));
  const next=game.players[(game.turn+game.direction+game.players.length)%game.players.length];
  const base=style==='rápido'?780:style==='cuidadoso'?1280:960;
  const delay=base+Math.min(options.length,7)*90+(game.phase==='challenge'?420:0)+Math.round((rng()+rng())*550);

  if(game.phase==='challenge'){
    const challenge=rng()<(style==='ousado'?.43:.16);
    return {action:{type:'challenge',challenge},delay};
  }
  if(!options.length)return {action:botAction(game),delay};

  const danger=next.hand.length<=2;
  const counts=COLORS.map(color=>player.hand.filter(card=>card.color===color).length);
  const weighted=options.map(card=>{
    const offensive=card.value==='draw2'||card.value==='draw4'||card.value==='skip';
    const weight=card.color?2+counts[COLORS.indexOf(card.color)]*.45:1;
    return {card,weight:weight+(offensive?(danger?6:style==='ousado'?3:1):0)};
  });
  let roll=rng()*weighted.reduce((sum,entry)=>sum+entry.weight,0);
  const picked=weighted.find(entry=>(roll-=entry.weight)<0)?.card??weighted[0].card;
  const colorScores=counts.map(count=>count+rng()*.8);
  const best=COLORS[colorScores.indexOf(Math.max(...colorScores))];
  return {action:{type:'play',cardId:picked.id,color:picked.color===null?best:undefined,callUno:player.hand.length===2},delay};
}

export function practiceReaction(before:Game,after:Game,rng=Math.random):{playerId:string;emoji:Emoji}|undefined{
  const top=after.discard.at(-1);
  const played=top?.id!==before.discard.at(-1)?.id;
  const actor=before.players[before.turn];
  const affected=after.players.find(player=>player.id!=='p0'&&player.hand.length-(before.players.find(old=>old.id===player.id)?.hand.length??0)>1);
  if(affected&&rng()<.86)return {playerId:affected.id,emoji:'😤'};
  if(!played)return;
  const next=before.players[(before.turn+before.direction+before.players.length)%before.players.length];
  const bot=actor.id==='p0'?next:actor;
  if(after.players.find(player=>player.id===actor.id)?.hand.length===1&&rng()<.76)return {playerId:bot.id,emoji:actor.id==='p0'?'👀':'👏'};
  if((top?.value==='draw4'||top?.value==='draw2'||top?.value==='skip')&&next.id!=='p0'&&rng()<.7)return {playerId:next.id,emoji:'😤'};
  if((top?.value==='reverse'||top?.value==='wild')&&rng()<.38)return {playerId:bot.id,emoji:'😂'};
}
