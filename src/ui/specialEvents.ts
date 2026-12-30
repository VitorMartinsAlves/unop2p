import type {Card,GameView} from '../game/types';
const SPECIAL=['draw2','draw4','wild','reverse','skip'] as const;
export type SpecialKind=typeof SPECIAL[number];
export function specialKind(value:Card['value']):SpecialKind|null{return typeof value==='string'&&(SPECIAL as readonly string[]).includes(value)?value as SpecialKind:null;}
export function newSpecial(previous:{id:string}|null,card:Card):SpecialKind|null{return previous&&previous.id!==card.id?specialKind(card.value):null;}

export function readTableAction(before:GameView, after:GameView){
  const played=before.discard.id!==after.discard.id;
  const special=played?specialKind(after.discard.value):null;
  const penalty=special==='draw2'||special==='draw4';
  const draws=after.players.flatMap(player=>{
    const previous=before.players.find(item=>item.id===player.id);
    const count=previous?player.count-previous.count:0;
    return count>0?[{id:player.id,count,penalty:count>1||before.pendingDraw>0||before.phase==='challenge'||(before.unoWindow===player.id&&before.turn!==player.id)||penalty}]:[];
  });
  const turnIndex=before.players.findIndex(player=>player.id===before.turn);
  const nextSeat=before.players[(turnIndex+before.direction+before.players.length)%before.players.length]?.id;
  return {
    actor:played?before.turn:null,
    special,
    target:special==='skip'||penalty?nextSeat:undefined,
    draws,
  };
}

