import {describe,it,expect} from 'vitest';
import {newSpecial,readTableAction,specialKind} from './specialEvents';
import {newGame,step,view} from '../game/engine';
import type {Card} from '../game/types';

describe('one-shot special card cues',()=>{
  it('recognizes special cards for audio cues',()=>{
    expect(['draw2','draw4','wild','reverse','skip'].map(v=>specialKind(v as Card['value']))).toEqual(['draw2','draw4','wild','reverse','skip']);
    expect(specialKind(7)).toBeNull();
  });
  it('does not replay cues on initial state or duplicate snapshots',()=>{
    const card:Card={id:'new',color:null,value:'draw4'};
    expect(newSpecial(null,card)).toBeNull();
    expect(newSpecial(card,card)).toBeNull();
    expect(newSpecial({id:'old'},card)).toBe('draw4');
  });
});

describe('efeitos da mesa',()=>{
  it('distingue quem joga e quem recebe +2 mesmo com nomes iguais e sentido invertido',()=>{
    const game=newGame(['Pessoa','Pessoa','Pessoa']);
    game.direction=-1;
    const card:Card={id:'penalty',color:game.activeColor,value:'draw2'};
    game.players[0].hand.push(card);
    const played=step(game,'p0',{type:'play',cardId:card.id});
    const previous=view(played,'spectator');
    expect(readTableAction(view(game,'spectator'),previous)).toEqual({actor:'p0',special:'draw2',target:'p2',draws:[]});
    const drawn=view(step(played,'p2',{type:'draw'}),'spectator');
    expect(readTableAction(previous,drawn).draws).toEqual([{id:'p2',count:2,penalty:true}]);
    expect(readTableAction(drawn,drawn).draws).toEqual([]);
  });

  it('identifica quem recebe as cartas de um desafio +4 bem-sucedido',()=>{
    const game=newGame(['Pessoa','Pessoa']);
    const card:Card={id:'wild',color:null,value:'draw4'};
    game.players[0].hand.push(card,{id:'matching',color:game.activeColor,value:1});
    const played=step(game,'p0',{type:'play',cardId:card.id,color:'blue'});
    const challenged=step(played,'p1',{type:'challenge',challenge:true});
    expect(readTableAction(view(played,'p1'),view(challenged,'p1')).draws).toEqual([{id:'p0',count:4,penalty:true}]);
  });
});
