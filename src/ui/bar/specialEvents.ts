import type {Card} from '../../game/types';
export const SPECIAL={
  draw2:{rings:2,duration:.9,arc:.50,flight:.54,mode:0},
  draw4:{rings:4,duration:1.25,arc:.76,flight:.70,mode:1},
  wild:{rings:1,duration:1.08,arc:.60,flight:.62,mode:2},
  reverse:{rings:2,duration:.88,arc:.44,flight:.49,mode:3},
  skip:{rings:1,duration:.72,arc:.32,flight:.40,mode:4},
} as const;
export type SpecialKind=keyof typeof SPECIAL;
export function specialKind(value:Card['value']):SpecialKind|null{return typeof value==='string'&&Object.prototype.hasOwnProperty.call(SPECIAL,value)?value as SpecialKind:null;}
export function newSpecial(previous:{id:string}|null,card:Card):SpecialKind|null{return previous&&previous.id!==card.id?specialKind(card.value):null;}

