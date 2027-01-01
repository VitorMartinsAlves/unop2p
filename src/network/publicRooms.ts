export type PublicRoom={code:string;name:string;players:number;playing:boolean};
export const ROOM_NAME_LIMIT=48;

export function readRoomAdvertisement(value:unknown):PublicRoom|null{
  if(!value||typeof value!=='object')return null;
  const room=value as Record<string,unknown>;
  if(typeof room.code!=='string'||!/^[a-f0-9]{20}$/.test(room.code)||
    typeof room.name!=='string'||!room.name.trim()||room.name.length>ROOM_NAME_LIMIT||
    typeof room.players!=='number'||!Number.isInteger(room.players)||room.players<1||room.players>4||
    typeof room.playing!=='boolean')return null;
  return {code:room.code,name:room.name,players:room.players,playing:room.playing};
}

/** Public advertisements are ephemeral and never contain game state or hands. */
export async function openPublicDirectory(onRooms:(rooms:PublicRoom[])=>void,advertisement:()=>PublicRoom|null){
  const {joinRoom}=await import('trystero');
  const directory=joinRoom({appId:'unop2p-public-rooms-v1',relayConfig:{warnOnRelayFailure:false}},'directory');
  const action=directory.makeAction('room-ad');
  const found=new Map<string,{room:PublicRoom;seen:number}>();
  let closed=false;
  const refresh=()=>{
    const now=Date.now();
    for(const [peer,entry] of found)if(now-entry.seen>20000)found.delete(peer);
    onRooms([...found.values()].map(entry=>entry.room));
  };
  const announce=()=>{
    const current=advertisement();
    if(current&&!closed)void action.send(current).catch(()=>{});
  };
  action.onMessage=(value,{peerId})=>{
    const room=readRoomAdvertisement(value);
    if(room)found.set(peerId,{room,seen:Date.now()});
    else found.delete(peerId);
    refresh();
  };
  directory.onPeerJoin=announce;
  directory.onPeerLeave=peer=>{found.delete(peer);refresh();};
  const timer=window.setInterval(()=>{announce();refresh();},5000);
  announce();
  return ()=>{
    closed=true;
    window.clearInterval(timer);
    void directory.leave();
  };
}
