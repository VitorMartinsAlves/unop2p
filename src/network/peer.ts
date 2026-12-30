/// <reference types="vite/client" />
import PeerJS, {type DataConnection, type PeerOptions} from 'peerjs';
import type {Action,GameView} from '../game/types';

export type Wire={kind:'action';id:number;action:Action}|{kind:'state';id:number;view:GameView}|{kind:'hello';id:number;name:string};
export const ROOM_PATTERN=/^[a-f0-9]{20}$/;
export function createRoomCode(){return Array.from(crypto.getRandomValues(new Uint8Array(10)),byte=>byte.toString(16).padStart(2,'0')).join('');}
export function parseRoom(input:string):string|null{
  const value=input.trim();
  if(ROOM_PATTERN.test(value.toLowerCase()))return value.toLowerCase();
  try{const code=new URL(value,location.href).searchParams.get('room')?.toLowerCase();return code&&ROOM_PATTERN.test(code)?code:null;}catch{return null;}
}
export function roomLink(code:string){const url=new URL(location.pathname,location.origin);url.searchParams.set('room',code);return url.toString();}
const localTest=import.meta.env.VITE_LOCAL_SIGNAL==='1'&&(location.hostname==='localhost'||location.hostname==='127.0.0.1');
const stunServers:RTCIceServer[]=[{urls:'stun:stun.l.google.com:19302'},{urls:'stun:stun1.l.google.com:19302'}];
async function connectionOptions():Promise<PeerOptions>{
  if(localTest)return {host:'127.0.0.1',port:9000,path:'/',secure:false,config:{iceServers:[]}};
  const iceServers=[...stunServers];
  const meteredApp=(import.meta.env.VITE_METERED_APP||'').trim();
  const meteredKey=(import.meta.env.VITE_METERED_TURN_KEY||'').trim();
  if(/^[a-z0-9-]+$/i.test(meteredApp)&&meteredKey){
    const controller=new AbortController();const timeout=window.setTimeout(()=>controller.abort(),5000);
    try{
      const url=new URL('https://'+meteredApp+'.metered.live/api/v1/turn/credentials');
      url.searchParams.set('apiKey',meteredKey);
      const response=await fetch(url,{signal:controller.signal,cache:'no-store'});
      if(response.ok){
        const servers:unknown=await response.json();
        if(Array.isArray(servers))for(const server of servers){
          if(!server||typeof server!=='object')continue;
          const urls=typeof server.urls==='string'?[server.urls]:Array.isArray(server.urls)?server.urls:[];
          if(urls.length&&urls.every((url:unknown)=>typeof url==='string'&&/^(stun|stuns|turn|turns):/i.test(url)))iceServers.push({urls,username:typeof server.username==='string'?server.username:undefined,credential:typeof server.credential==='string'?server.credential:undefined});
        }
      }
    }catch{/* Fall back to STUN if the optional service is unavailable. */}finally{window.clearTimeout(timeout);}
  }
  return {secure:true,config:{iceServers}};
}
type Status='connecting'|'waiting'|'connected'|'disconnected'|'failed';
export class Peer {
  private broker:PeerJS|null=null;
  private connection:DataConnection|null=null;
  private stopped=false;
  private timer:number|undefined;
  onMessage:(message:Wire)=>void=()=>{};
  onStatus:(status:Status,detail?:string)=>void=()=>{};
  get isRegistered(){return !!this.broker?.open&&!this.broker.destroyed;}
  get isOpen(){return !!this.connection?.open;}
  private clear(){if(this.timer!==undefined)window.clearTimeout(this.timer);this.timer=undefined;}
  private deadline(message:string,keepRoom=false){this.clear();this.timer=window.setTimeout(()=>{if(!this.stopped&&!this.isOpen){if(keepRoom&&this.isRegistered){const conn=this.connection;this.connection=null;conn?.close();this.onStatus('waiting',message);}else{this.close();this.onStatus('failed',message);}}},25000);}
  async start(room:string,asHost:boolean){
    if(!ROOM_PATTERN.test(room))throw Error('Convite inválido.');
    this.stopped=false;
    this.onStatus('connecting');
    const options=await connectionOptions();if(this.stopped)return;
    const broker=asHost?new PeerJS('unop2p-'+room,options):new PeerJS(options);
    this.broker=broker;
    this.deadline('Não foi possível acessar o serviço de conexão. Tente novamente.');
    broker.on('open',()=>{
      if(this.stopped)return;
      this.clear();
      if(asHost)this.onStatus('waiting');
      else{this.deadline('Não foi possível concluir a conexão direta. Confira se a sala ainda está aberta e tente novamente. Algumas redes exigem TURN.');this.bind(broker.connect('unop2p-'+room,{reliable:true,serialization:'json'}));}
    });
    broker.on('connection',conn=>{if(this.stopped||!asHost||this.connection){conn.on('open',()=>conn.close());return;}this.bind(conn);this.deadline('O convidado não conseguiu conectar. O mesmo link continua disponível.',true);});
    broker.on('error',err=>{
      if(this.stopped||this.isOpen)return;
      const message=err.type==='peer-unavailable'?'Sala não encontrada. Peça ao anfitrião para abrir a sala.':err.type==='unavailable-id'?'Essa sala ainda está em uso. Aguarde um instante e tente novamente.':'Não foi possível estabelecer a conexão. Confira a internet e tente novamente.';
      this.close();this.onStatus('failed',message);
    });
    broker.on('disconnected',()=>{if(this.stopped)return;try{broker.reconnect();if(!this.isOpen)this.deadline('Serviço de sinalização indisponível. Tente novamente.');}catch{if(!this.isOpen){this.close();this.onStatus('failed','Serviço de sinalização indisponível.');}}});
    broker.on('close',()=>{if(!this.stopped){this.clear();this.onStatus('disconnected','A sala foi encerrada.');}});
  }
  private bind(conn:DataConnection){
    this.connection=conn;
    conn.on('open',()=>{if(this.stopped||this.connection!==conn)return;this.clear();this.onStatus('connected');});
    conn.on('data',(data:unknown)=>{
      if(this.stopped||this.connection!==conn||!data||typeof data!=='object')return;
      const x=data as Wire;
      if(!Number.isSafeInteger(x.id)||x.id<=0)return;
      if(x.kind==='hello'&&typeof x.name==='string'&&x.name.length<=24||x.kind==='action'&&x.action&&typeof x.action==='object'||x.kind==='state'&&x.view&&typeof x.view==='object')this.onMessage(x);
    });
    const lost=()=>{if(this.stopped||this.connection!==conn)return;this.connection=null;this.clear();conn.close();this.onStatus('disconnected','Conexão perdida.');};
    conn.on('close',lost);conn.on('error',lost);
  }
  send(message:Wire){if(!this.connection?.open)throw Error('Conexão P2P indisponível.');this.connection.send(message);}
  close(){this.stopped=true;this.clear();const conn=this.connection;this.connection=null;conn?.close();this.broker?.destroy();this.broker=null;}
}
