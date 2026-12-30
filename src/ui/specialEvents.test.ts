import {describe,it,expect} from 'vitest';
import {newSpecial,specialKind} from './specialEvents';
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
