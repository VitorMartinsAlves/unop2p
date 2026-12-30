import {describe,expect,it} from 'vitest';
import {newGame,step,view} from './engine';

describe('partidas com quatro pessoas',()=>{
  it('não revela nenhuma mão ao espectador',()=>{
    const game=newGame(['Ana','Bia','Caio','Dani']);
    const spectator=view(game,'spectator');
    expect(spectator.hand).toEqual([]);
    expect(spectator.players.every(player=>player.hand===undefined)).toBe(true);
    expect('deck' in spectator).toBe(false);
  });
  it('acumula todas as cartas +2 empilhadas',()=>{
    const game=newGame(['Ana','Bia','Caio','Dani'],{stacking:true,drawToMatch:false,challengeDraw4:true});
    game.pendingDraw=4;
    game.discard=[{id:'top',color:'red',value:'draw2'}];
    game.activeColor='red';
    game.players[0].hand=[{id:'stack',color:'blue',value:'draw2'},{id:'keep',color:'red',value:3}];
    expect(step(game,'p0',{type:'play',cardId:'stack'}).pendingDraw).toBe(6);
  });
});
