import {describe,it,expect} from 'vitest';import {buildDeck,DEFAULT_SETTINGS,legalPlay,newGame,newRound,points,step,view} from './engine';
describe('engine',()=>{it('builds the standard 108-card deck',()=>expect(buildDeck()).toHaveLength(108));it('deals seven unique cards to each player',()=>{const g=newGame(['Ana','Bia']);expect(g.players.every(p=>p.hand.length===7)).toBe(true);expect(new Set([...g.players.flatMap(p=>p.hand),...g.deck,...g.discard].map(c=>c.id)).size).toBe(108);});it('hides opponent hand in filtered view',()=>{const g=newGame(['Ana','Bia']);const v=view(g,'p0');expect(v.players[1].hand).toBeUndefined();expect(v.players[0].hand).toHaveLength(7);expect('deck' in v).toBe(false);});it('does not allow illegal actions',()=>{const g=newGame(['Ana','Bia']);expect(()=>step(g,'p1',{type:'draw'})).toThrow(/vez/);expect(()=>step(g,'p0',{type:'play',cardId:'missing'})).toThrow();});it('draws one card and skips turn by default',()=>{const g=newGame(['Ana','Bia']);const n=step(g,'p0',{type:'draw'});expect(n.players[0].hand).toHaveLength(8);expect(n.turn).toBe(1);});it('supports playing a compatible card',()=>{const g=newGame(['Ana','Bia']);const playable=g.players[0].hand.find(c=>legalPlay(g,c));if(!playable)return;const n=step(g,'p0',{type:'play',cardId:playable.id,color:playable.color===null?'red':undefined});expect(n.players[0].hand).toHaveLength(6);});it('does not mutate earlier state',()=>{const g=newGame(['Ana','Bia']);step(g,'p0',{type:'draw'});expect(g.players[0].hand).toHaveLength(7);});it('scores action and wild cards correctly',()=>{expect(points([{id:'1',color:'red',value:7},{id:'2',color:'red',value:'skip'},{id:'3',color:null,value:'draw4'}])).toBe(77);});it('supports default settings',()=>expect(DEFAULT_SETTINGS.challengeDraw4).toBe(true));});

it('preserva vitórias e pontos entre rodadas e zera o placar após a série',()=>{
  const start=(previous?:ReturnType<typeof newRound>)=>newRound(['Ana','Bia'],DEFAULT_SETTINGS,3,previous);
  const win=(game:ReturnType<typeof newRound>)=>{
    const card={id:'last',color:game.activeColor,value:7};
    game.players[0].hand=[card];
    return step(game,'p0',{type:'play',cardId:card.id});
  };
  const first=win(start());
  expect(view(first,'spectator')).toMatchObject({wins:{p0:1},history:['Ana jogou 7.','Ana venceu a rodada!']});
  const second=start(first);
  expect(second.round).toBe(2);
  expect(second.scores).toEqual(first.scores);
  expect(second.history).toBeUndefined();
  const final=win(second);
  expect(final.seriesWinner).toBe('p0');
  expect(start(final)).toMatchObject({round:1,scores:{}});
  expect(start(final).wins).toBeUndefined();
});

it('guarda só as seis últimas ações públicas e não expõe compras',()=>{
  let game=newGame(['Ana','Bia']);
  for(let index=0;index<9;index++)game=step(game,game.players[game.turn].id,{type:'draw'});
  const spectator=view(game,'spectator');
  expect(spectator.history).toHaveLength(6);
  expect(spectator.history?.at(-1)).toBe('Ana comprou uma carta.');
  expect(spectator.players.every(player=>player.hand===undefined)).toBe(true);
});
