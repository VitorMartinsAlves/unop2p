import type {Action,Card,Color,Game,GameView,Player,Settings,Value} from './types';
import {PRESETS,type SeriesLength} from './roomOptions';
export const COLORS:Color[]=['red','yellow','green','blue'];
export const DEFAULT_SETTINGS:Settings={...PRESETS[0].settings};
export const ROUND_START='Partida iniciada!';
let seq=0;
const make=(color:Color|null,value:Value):Card=>({id:String(++seq),color,value});
export function buildDeck():Card[]{const d:Card[]=[];for(const color of COLORS){d.push(make(color,0));for(let n=1;n<=9;n++)for(let i=0;i<2;i++)d.push(make(color,n));for(const action of ['skip','reverse','draw2'] as const)for(let i=0;i<2;i++)d.push(make(color,action));}for(let i=0;i<4;i++){d.push(make(null,'wild'));d.push(make(null,'draw4'));}return d;}
export function shuffled<T>(input:T[],rng:()=>number=Math.random):T[]{const d=[...input];for(let i=d.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[d[i],d[j]]=[d[j],d[i]];}return d;}
const same=(a:Card,b:Card)=>a.value===b.value;
export function legalPlay(g:Game,c:Card):boolean{if(g.phase!=='playing')return false;if(g.pendingDraw>0)return g.settings.stacking&&c.value==='draw2'&&g.discard.at(-1)?.value==='draw2';if(c.color===null)return true;return c.color===g.activeColor||same(c,g.discard[g.discard.length-1]);}
function next(g:Game,steps=1){g.turn=(g.turn+g.players.length+g.direction*steps+g.players.length*steps)%g.players.length;}
function refill(g:Game){if(g.deck.length||g.discard.length<2)return;const top=g.discard.pop()!;g.deck=shuffled(g.discard);g.discard=[top];}
function take(g:Game,player:Player,count:number){for(let i=0;i<count;i++){refill(g);const card=g.deck.pop();if(!card)break;player.hand.push(card);}}
export function newGame(names:string[],settings:Settings=DEFAULT_SETTINGS):Game{if(names.length<2||names.length>4)throw Error('São necessários de 2 a 4 jogadores.');const cards=shuffled(buildDeck());const players=names.map((name,i)=>({id:'p'+i,name,hand:cards.splice(-7)}));let top=cards.pop()!;while(top.color===null||typeof top.value!=='number'){cards.unshift(top);top=cards.pop()!;}return {players,deck:cards,discard:[top],activeColor:top.color!,turn:0,direction:1,pendingDraw:0,phase:'playing',winner:null,unoDeclared:[],unoWindow:null,lastAction:ROUND_START,round:1,scores:{},settings:{...settings}};}
export function points(cards:Card[]):number{return cards.reduce((sum,c)=>sum+(typeof c.value==='number'?c.value:c.value==='wild'||c.value==='draw4'?50:20),0);}
export function newRound(names:string[],settings:Settings,seriesLength:SeriesLength,previous?:Game|null):Game{
  const game=newGame(names,settings);
  game.seriesLength=seriesLength;
  if(previous&&!previous.seriesWinner&&(previous.seriesLength??1)===seriesLength){
    game.round=previous.round+Number(previous.phase==='finished');
    game.scores={...previous.scores};
    game.wins={...previous.wins};
  }
  return game;
}
function finish(g:Game,p:Player){
  if(p.hand.length)return;
  g.phase='finished';g.winner=p.id;
  g.scores[p.id]=(g.scores[p.id]||0)+g.players.filter(x=>x.id!==p.id).reduce((s,x)=>s+points(x.hand),0);
  g.wins??={};
  g.wins[p.id]=(g.wins[p.id]??0)+1;
  const length=g.seriesLength??1;
  if(length>1&&g.wins[p.id]>=(length+1)/2)g.seriesWinner=p.id;
}
export function step(previous:Game,actor:string,action:Action):Game{
  const game=applyAction(previous,actor,action);
  const entries=game.winner?[game.lastAction,`${game.players.find(player=>player.id===game.winner)?.name} venceu a rodada!`]:[game.lastAction];
  game.history=[...(previous.history??[]),...entries].slice(-6);
  return game;
}
function applyAction(previous:Game,actor:string,action:Action):Game{const g:Game=structuredClone(previous);const idx=g.players.findIndex(p=>p.id===actor);if(idx<0)throw Error('Jogador desconhecido.');const p=g.players[idx];if(g.phase==='finished')throw Error('A rodada terminou.');if(action.type==='uno'){if(p.hand.length!==1)throw Error('Você só pode declarar UNO com uma carta.');g.unoDeclared=[...new Set([...g.unoDeclared,p.id])];if(g.unoWindow===p.id)g.unoWindow=null;g.lastAction=p.name+' declarou UNO!';return g;}
if(action.type==='catch'){const target=g.players.find(x=>x.id===action.target);if(!target||g.unoWindow!==target.id||g.unoDeclared.includes(target.id))throw Error('Não há UNO para contestar.');take(g,target,2);g.unoWindow=null;g.lastAction=target.name+' esqueceu de dizer UNO (+2).';return g;}
if(g.players[g.turn].id!==actor)throw Error('Aguarde sua vez.');
if(g.phase==='challenge'){if(action.type!=='challenge'||!g.challenge||g.challenge.victim!==actor)throw Error('Resolva o desafio +4.');const offender=g.players.find(x=>x.id===g.challenge!.offender)!;if(action.challenge&&g.challenge.wasLegal){take(g,p,6);g.lastAction='Desafio falhou: +6 para '+p.name;}else if(action.challenge){take(g,offender,4);g.lastAction='Desafio venceu: +4 para '+offender.name;}else{take(g,p,4);g.lastAction=p.name+' comprou quatro cartas.';}const succeeded=action.challenge&&!g.challenge.wasLegal;g.challenge=undefined;g.phase='playing';if(!succeeded)next(g);if(offender.hand.length===0)finish(g,offender);return g;}
if(g.phase!=='playing')throw Error('Ação indisponível.');
if(action.type==='draw'){if(g.pendingDraw){take(g,p,g.pendingDraw);g.lastAction=p.name+' comprou '+g.pendingDraw+' cartas.';g.pendingDraw=0;next(g);return g;}take(g,p,1);g.lastAction=p.name+' comprou uma carta.';if(!g.settings.drawToMatch)next(g);return g;}
if(action.type==='pass'){if(!g.settings.drawToMatch)throw Error('Passar está desativado.');next(g);g.lastAction=p.name+' passou.';return g;}
if(action.type!=='play')throw Error('Ação inválida.');const ci=p.hand.findIndex(c=>c.id===action.cardId);if(ci===-1)throw Error('Carta indisponível.');const c=p.hand[ci];if(!legalPlay(g,c))throw Error('Carta não permitida.');if(c.color===null&&!action.color)throw Error('Escolha uma cor.');if(action.color&&!COLORS.includes(action.color))throw Error('Cor inválida.');const wasLegal=c.value!=='draw4'||!p.hand.some(x=>x.id!==c.id&&x.color===g.activeColor);const wasPending=g.pendingDraw;p.hand.splice(ci,1);g.discard.push(c);g.activeColor=c.color??action.color!;g.pendingDraw=0;g.unoWindow=null;if(p.hand.length===1){if(action.callUno)g.unoDeclared=[...new Set([...g.unoDeclared,p.id])];else g.unoWindow=p.id;}g.lastAction=p.name+' jogou '+String(c.value)+'.';
if(c.value==='reverse'){g.direction=g.direction===1?-1:1;next(g,g.players.length===2?2:1);}else if(c.value==='skip'){next(g,2);}else if(c.value==='draw2'){g.pendingDraw=wasPending+2;next(g);}else if(c.value==='draw4'){next(g);if(g.settings.challengeDraw4){g.phase='challenge';g.challenge={offender:p.id,victim:g.players[g.turn].id,wasLegal};}else g.pendingDraw=4;}else next(g);
if(c.value==='draw2'&&p.hand.length===0){const victim=g.players[g.turn];take(g,victim,g.pendingDraw);g.pendingDraw=0;}
if(c.value==='draw4'&&p.hand.length===0&&g.phase==='challenge'){/* outcome must resolve before victory */return g;}
finish(g,p);return g;}
export function view(g:Game,viewer:string):GameView{const hand=g.players.find(p=>p.id===viewer)?.hand||[];return {settings:{...g.settings},players:g.players.map(p=>({id:p.id,name:p.name,count:p.hand.length,...(p.avatar!==undefined?{avatar:p.avatar}:{}),...(p.id===viewer?{hand:p.hand}:{})})),hand,discard:g.discard[g.discard.length-1],activeColor:g.activeColor,turn:g.players[g.turn].id,direction:g.direction,pendingDraw:g.pendingDraw,phase:g.phase,winner:g.winner,deckCount:g.deck.length,lastAction:g.lastAction,unoWindow:g.unoWindow,challenge:g.challenge?{victim:g.challenge.victim}:undefined,scores:g.scores,round:g.round,wins:g.wins,seriesLength:g.seriesLength,seriesWinner:g.seriesWinner,history:g.history};}
