import {expect,it} from 'vitest';
import {newGame,step} from './engine';
import {nicknameAt} from './practiceRooms';
import {practiceDecision,practiceReaction} from './practiceBot';

it('não repete nicks quando atravessa vários ciclos de nomes',()=>{
  const sample=Array.from({length:3500},(_,index)=>nicknameAt(BigInt(index),37n));
  expect(new Set(sample).size).toBe(sample.length);
});

it('evita repetir partes de apelidos entre jogadores que aparecem no mesmo lobby',()=>{
  const signature=(name:string)=>name.normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase().match(/[a-z0-9]+/g)?.filter(word=>!['da','das','de','do','dos','na'].includes(word))??[];
  for(let start=0;start<90;start++){
    const words=Array.from({length:10},(_,index)=>signature(nicknameAt(BigInt(start+index),34n))).flat();
    expect(new Set(words).size).toBe(words.length);
  }
});

it('varia a espera por perfil e escolhe uma jogada válida',()=>{
  const game=newGame(['Ana','Bia','Caio']);
  game.turn=1;
  const quick=practiceDecision(game,'rápido',()=>.4);
  const deliberate=practiceDecision(game,'cuidadoso',()=>.4);
  expect(quick.delay).toBeGreaterThan(700);
  expect(deliberate.delay).toBeGreaterThan(quick.delay);
  expect(()=>step(game,'p1',deliberate.action)).not.toThrow();
});

it('reage a uma penalidade na mesa sem precisar ler cartas compradas',()=>{
  const game=newGame(['Ana','Bia','Caio']);
  game.turn=1;
  game.pendingDraw=2;
  const after=step(game,'p1',{type:'draw'});
  expect(practiceReaction(game,after,()=>0)).toEqual({playerId:'p1',emoji:'😤'});
});
