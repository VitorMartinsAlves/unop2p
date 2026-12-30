import {describe,expect,it} from 'vitest';
import {readRoomAdvertisement} from './publicRooms';

describe('anúncios de salas públicas',()=>{
  it('aceita apenas salas válidas com vagas',()=>{
    expect(readRoomAdvertisement({code:'0123456789abcdef0123',name:'Mesa da Ana',players:2,playing:true})).toEqual({code:'0123456789abcdef0123',name:'Mesa da Ana',players:2,playing:true});
    expect(readRoomAdvertisement({code:'invalid',name:'Sala',players:1,playing:false})).toBeNull();
    expect(readRoomAdvertisement({code:'0123456789abcdef0123',name:'Sala',players:5,playing:false})).toBeNull();
    expect(readRoomAdvertisement({code:'0123456789abcdef0123',name:'Sala',players:1,playing:'yes'})).toBeNull();
  });
});
