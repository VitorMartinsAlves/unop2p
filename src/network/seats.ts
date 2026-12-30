import type {RoomMember} from './peer';

export function selectSeats<T extends readonly [string,RoomMember]>(members:readonly T[],roundFinished:boolean):T[]{
  const ordered=roundFinished?[...members.filter(([,member])=>!member.playerId),...members.filter(([,member])=>member.playerId)]:members;
  return ordered.slice(0,3);
}
