import type {Action,GameView} from '../game/types';
export type Wire={kind:'action';id:number;action:Action}|{kind:'state';id:number;view:GameView};
export class Peer {
  connection:RTCPeerConnection;
  channel:RTCDataChannel|null=null;
  onMessage:(message:Wire)=>void=()=>{};
  onStatus:(status:string)=>void=()=>{};
  constructor(){const local=location.hostname==='localhost'||location.hostname==='127.0.0.1';this.connection=new RTCPeerConnection({iceServers:local?[]:[{urls:'stun:stun.l.google.com:19302'},{urls:'stun:stun1.l.google.com:19302'}]});this.connection.onconnectionstatechange=()=>{const s=this.connection.connectionState;if(s==='failed'||s==='disconnected'||s==='closed')this.onStatus(s);else if(s!=='connected')this.onStatus('RTC '+s);};this.connection.oniceconnectionstatechange=()=>{const s=this.connection.iceConnectionState;if(s==='failed'||s==='disconnected'||s==='closed')this.onStatus(s);};}
  wire(channel:RTCDataChannel){this.channel=channel;channel.onopen=()=>this.onStatus('connected');channel.onclose=()=>this.onStatus('disconnected');channel.onmessage=event=>{try{const raw:unknown=JSON.parse(String(event.data));if(raw&&typeof raw==='object'&&'kind' in raw){const x=raw as Wire;if((x.kind==='action'||x.kind==='state')&&Number.isSafeInteger(x.id)&&x.id>0)this.onMessage(x);}}catch{/* reject malformed wire data */}};}
  async ice(){if(this.connection.iceGatheringState==='complete')return;await new Promise<void>((resolve,reject)=>{const timer=setTimeout(()=>{this.connection.removeEventListener('icegatheringstatechange',check);reject(new Error('Tempo esgotado na coleta ICE.'));},20000);const check=()=>{if(this.connection.iceGatheringState==='complete'){clearTimeout(timer);this.connection.removeEventListener('icegatheringstatechange',check);resolve();}};this.connection.addEventListener('icegatheringstatechange',check);check();});}
  async offer(){this.wire(this.connection.createDataChannel('unop2p',{ordered:true}));await this.connection.setLocalDescription(await this.connection.createOffer());await this.ice();return JSON.stringify(this.connection.localDescription);}
  async answer(offer:string){const desc=JSON.parse(offer) as RTCSessionDescriptionInit;if(desc.type!=='offer'||typeof desc.sdp!=='string')throw Error('Oferta inválida.');this.connection.ondatachannel=e=>this.wire(e.channel);await this.connection.setRemoteDescription(desc);await this.connection.setLocalDescription(await this.connection.createAnswer());await this.ice();return JSON.stringify(this.connection.localDescription);}
  async accept(answer:string){const desc=JSON.parse(answer) as RTCSessionDescriptionInit;if(desc.type!=='answer'||typeof desc.sdp!=='string')throw Error('Resposta inválida.');await this.connection.setRemoteDescription(desc);}
  send(message:Wire){if(this.channel?.readyState!=='open')throw Error('Conexão P2P indisponível.');this.channel.send(JSON.stringify(message));}
  close(){this.channel?.close();this.connection.close();}
}
