import {describe,expect,it} from 'vitest';
import {selectSeats} from './seats';

describe('vagas de uma nova rodada',()=>{
  it('prioriza espectadores quando a rodada terminou',()=>{
    const members=[['a',{name:'A',playerId:'p1'}],['b',{name:'B',playerId:'p2'}],['c',{name:'C',playerId:'p3'}],['d',{name:'D',playerId:null}]] as const;
    expect(selectSeats(members,true).map(([id])=>id)).toEqual(['d','a','b']);
    expect(selectSeats(members,false).map(([id])=>id)).toEqual(['a','b','c']);
  });
});
