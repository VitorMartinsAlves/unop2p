import {useEffect,useRef,useState} from 'react';
import {openPublicDirectory,type PublicRoom} from '../network/publicRooms';
import type {PracticeRoom} from '../game/practiceRooms';

type Props={advertisement:PublicRoom|null;onJoin?:(code:string)=>void;practice?:readonly PracticeRoom[];onPractice?:(room:PracticeRoom)=>void;online?:number};
export default function PublicRooms({advertisement,onJoin,practice=[],onPractice,online}:Props){
  const current=useRef(advertisement);
  current.current=advertisement;
  const [rooms,setRooms]=useState<PublicRoom[]>([]);
  const [error,setError]=useState(false);
  useEffect(()=>{
    let cancelled=false;
    let close:(()=>void)|undefined;
    void openPublicDirectory(setRooms,()=>current.current).then(stop=>{
      if(cancelled)stop();else close=stop;
    }).catch(()=>{if(!cancelled)setError(true);});
    return ()=>{cancelled=true;close?.();};
  },[]);
  if(!onJoin)return null;
  return <section className="public-rooms" aria-label="Salas públicas">
    <div className="public-rooms-heading"><h3>Salas públicas</h3>{online!==undefined&&<span className="presence-count"><span className="status-dot"/>{online} online</span>}</div>
    <p className="muted">Escolha uma mesa pra jogar ou assistir.</p>
    {error&&<p role="status" className="muted">A descoberta P2P está indisponível. Você ainda pode usar um convite ou jogar nas mesas locais.</p>}
    {rooms.map(room=><div className="public-room" key={room.code}>
        <div><strong>{room.name}</strong><span>{room.playing?'Partida em andamento · assistir':`${room.players}/4 jogadores`}</span></div>
        <button className="secondary"  onClick={()=>onJoin(room.code)}>Entrar</button>
    </div>)}
    {onPractice&&practice.map(room=><div className="public-room" key={room.id} data-practice-room data-room-capacity={room.capacity}>
      <div><strong>{room.name}</strong><span>{room.bots.length}/{room.capacity} jogadores · {room.bots[0].name}</span></div>
      <button className="secondary" aria-label={`Entrar em ${room.name}`} onClick={()=>onPractice(room)}>Entrar</button>
    </div>)}
  </section>;
}
