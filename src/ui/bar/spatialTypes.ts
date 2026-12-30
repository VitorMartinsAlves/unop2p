import type {Card,Color} from '../../game/types';
export type SpatialState={
  viewer:string;round:number;hand:{card:Card;legal:boolean}[];discard:Card;deckCount:number;
  opponent:{id:string;name:string;count:number}|null;myTurn:boolean;canDraw:boolean;blocked:boolean;
  selected:string|null;page:number;pageSize:number;lastAction:string;activeColor:Color;winner:string|null;
};
export type SpatialActions={onCard:(id:string)=>void;onDraw:()=>void};
export const CARD_PALETTE:Record<Color,string>={red:'#c93950',yellow:'#e4ad38',green:'#16845f',blue:'#386ec7'};
