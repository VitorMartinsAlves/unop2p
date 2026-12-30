import type {SeriesLength} from './roomOptions';

export type Color='red'|'yellow'|'green'|'blue';
export type Value=number|'skip'|'reverse'|'draw2'|'wild'|'draw4';
export type Card={id:string;color:Color|null;value:Value};
export type Player={id:string;name:string;hand:Card[];avatar?:number};
export type Settings={stacking:boolean;drawToMatch:boolean;challengeDraw4:boolean};
type RoundProgress={round:number;scores:Record<string,number>;wins?:Record<string,number>;seriesLength?:SeriesLength;seriesWinner?:string;history?:string[]};
export type Game=RoundProgress&{players:Player[];deck:Card[];discard:Card[];activeColor:Color;turn:number;direction:1|-1;pendingDraw:number;phase:'playing'|'choose-color'|'challenge'|'finished';winner:string|null;unoDeclared:string[];unoWindow:string|null;challenge?:{offender:string;victim:string;wasLegal:boolean};lastAction:string;settings:Settings};
export type Action={type:'play';cardId:string;color?:Color;callUno?:boolean}|{type:'draw'}|{type:'pass'}|{type:'uno'}|{type:'catch';target:string}|{type:'challenge';challenge:boolean};
export type GameView=RoundProgress&{settings?:Settings;players:{id:string;name:string;count:number;hand?:Card[];avatar?:number}[];discard:Card;activeColor:Color;turn:string;direction:1|-1;pendingDraw:number;phase:Game['phase'];winner:string|null;hand:Card[];deckCount:number;lastAction:string;unoWindow:string|null;challenge?:{victim:string}};
