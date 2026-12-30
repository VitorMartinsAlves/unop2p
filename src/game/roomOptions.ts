import type {Settings} from './types';

export type SeriesLength=1|3|5;
export const PRESETS=[
  {name:'Clássico',settings:{stacking:false,drawToMatch:false,challengeDraw4:true}},
  {name:'Rápido',settings:{stacking:false,drawToMatch:false,challengeDraw4:false}},
  {name:'Caos',settings:{stacking:true,drawToMatch:true,challengeDraw4:true}},
] as const;
export const HOUSE_RULES=[
  {key:'stacking',label:'Empilhar +2',description:'Permite responder a um +2 com outro +2'},
  {key:'drawToMatch',label:'Comprar até combinar',description:'Permite comprar novamente ou passar'},
  {key:'challengeDraw4',label:'Desafiar +4',description:'Permite contestar uma jogada de +4'},
] as const;
export const REACTIONS=[
  {emoji:'😂',label:'Rir'},
  {emoji:'😤',label:'Reclamar'},
  {emoji:'👀',label:'De olho'},
  {emoji:'👏',label:'Aplaudir'},
] as const;
export type Emoji=typeof REACTIONS[number]['emoji'];

export function isEmoji(value:unknown):value is Emoji{
  return REACTIONS.some(item=>item.emoji===value);
}

export function presetName(settings:Settings){
  return PRESETS.find(preset=>HOUSE_RULES.every(({key})=>preset.settings[key]===settings[key]))?.name??'Personalizado';
}
