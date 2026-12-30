import {useEffect,useRef,useState} from 'react';
import {openPublicDirectory,type PublicRoom} from '../network/publicRooms';

type Props={advertisement:PublicRoom|null;onJoin?:(code:string)=>void};
export default function PublicRooms({advertisement,onJoin}:Props){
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
    <h3>Salas públicas</h3>
    <p className="muted">Salas abertas por outros jogadores. A lista pode levar alguns segundos para atualizar.</p>
    {error?<p role="status">Não foi possível conectar à descoberta de salas. Use um convite.</p>:
      rooms.length?rooms.map(room=><div className="public-room" key={room.code}>
        <div><strong>{room.name}</strong><span>{room.playing?'Partida em andamento · assistir':`${room.players}/4 jogadores`}</span></div>
        <button className="secondary"  onClick={()=>onJoin(room.code)}>Entrar</button>
      </div>):<p role="status" className="muted">Nenhuma sala disponível por enquanto. Crie uma sala pública ou compartilhe um convite.</p>}
  </section>;
}
