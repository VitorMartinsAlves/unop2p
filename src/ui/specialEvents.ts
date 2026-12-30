import type {Card} from '../game/types';
const SPECIAL=['draw2','draw4','wild','reverse','skip'] as const;
export type SpecialKind=typeof SPECIAL[number];
export function specialKind(value:Card['value']):SpecialKind|null{return typeof value==='string'&&(SPECIAL as readonly string[]).includes(value)?value as SpecialKind:null;}
export function newSpecial(previous:{id:string}|null,card:Card):SpecialKind|null{return previous&&previous.id!==card.id?specialKind(card.value):null;}

