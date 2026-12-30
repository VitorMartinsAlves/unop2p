import {useEffect,useRef} from 'react';
import type {Card} from '../../game/types';
import {newSpecial,type SpecialKind} from './specialEvents';
export type AudioLevels={master:number;effects:number;ambient:number};
export const DEFAULT_AUDIO:AudioLevels={master:.7,effects:.7,ambient:.22};
export function readAudioLevels():AudioLevels{
  try{const a=JSON.parse(localStorage.getItem('unop2p_audio_levels')||'null');if(a&&[a.master,a.effects,a.ambient].every(n=>typeof n==='number'&&n>=0&&n<=1))return a;}catch{/* fallback */}
  return DEFAULT_AUDIO;
}
type Nodes={context:AudioContext;master:GainNode;effects:GainNode;ambient:GainNode;noise:AudioBuffer;loop:AudioBufferSourceNode};
function noiseBuffer(context:AudioContext,seconds:number){const b=context.createBuffer(1,Math.ceil(context.sampleRate*seconds),context.sampleRate),d=b.getChannelData(0);let brown=0;for(let i=0;i<d.length;i++){brown=.94*brown+.06*(Math.random()*2-1);d[i]=brown;}return b;}
// HRTF source at the table, moving toward the receiving player for a penalty.
function specialSound(n:Nodes,kind:SpecialKind,localActor:boolean){
  const c=n.context,t=c.currentTime,p=c.createPanner(),out=c.createGain();p.panningModel='HRTF';p.distanceModel='inverse';p.refDistance=1;p.maxDistance=12;p.rolloffFactor=.65;p.connect(out).connect(n.effects);out.gain.value=.68;
  p.positionX.setValueAtTime(.35,t);p.positionY.setValueAtTime(-.22,t);p.positionZ.setValueAtTime(-1.7,t);
  if(kind==='draw2'||kind==='draw4'){p.positionZ.linearRampToValueAtTime(localActor?-2.8:-.65,t+.70);}
  if(kind==='wild'||kind==='reverse'){p.positionX.setValueAtTime(-.85,t);p.positionX.linearRampToValueAtTime(.85,t+.38);p.positionX.linearRampToValueAtTime(.15,t+.72);}
  const duration=kind==='draw4'?1.05:kind==='wild'?.85:.75;
  function hit(at:number,frequency:number,end:number,length:number,volume:number,type:OscillatorType='triangle'){
    const o=c.createOscillator(),g=c.createGain();o.type=type;o.frequency.setValueAtTime(frequency,at);o.frequency.exponentialRampToValueAtTime(end,at+length);g.gain.setValueAtTime(.001,at);g.gain.linearRampToValueAtTime(volume,at+.014);g.gain.exponentialRampToValueAtTime(.001,at+length);o.connect(g).connect(p);o.start(at);o.stop(at+length+.005);o.onended=()=>{o.disconnect();g.disconnect();};
  }
  function sweep(at:number,len:number,frequency:number,end:number,volume:number){
    const s=c.createBufferSource(),f=c.createBiquadFilter(),g=c.createGain();s.buffer=n.noise;f.type='bandpass';f.Q.value=1.9;f.frequency.setValueAtTime(frequency,at);f.frequency.exponentialRampToValueAtTime(end,at+len);g.gain.setValueAtTime(.001,at);g.gain.linearRampToValueAtTime(volume,at+.035);g.gain.exponentialRampToValueAtTime(.001,at+len);s.connect(f).connect(g).connect(p);s.start(at,Math.random()*.5,len);s.onended=()=>{s.disconnect();f.disconnect();g.disconnect();};
  }
  switch(kind){
    case 'draw2':for(let i=0;i<2;i++){hit(t+i*.15,185-i*35,65,.16,.23);sweep(t+i*.15,.16,1700,430,.45);}break;
    case 'draw4':for(let i=0;i<4;i++){hit(t+i*.13,220-i*30,48,.19,.24);sweep(t+i*.13,.20,2400,350,.42);}hit(t+.52,80,38,.30,.18,'sine');break;
    case 'wild':sweep(t,.61,340,3200,.48);hit(t+.32,460,920,.34,.11,'sine');hit(t+.53,770,510,.22,.075,'sine');break;
    case 'reverse':sweep(t,.28,2700,380,.48);sweep(t+.20,.34,380,2400,.45);hit(t+.24,255,490,.20,.09);break;
    case 'skip':hit(t,145,45,.20,.24);sweep(t,.19,1200,270,.32);break;
  }
  // Release the panner after the one-shot sources end, even when the audio is muted.
  const tail=c.createBufferSource();tail.buffer=c.createBuffer(1,Math.ceil(c.sampleRate*duration),c.sampleRate);tail.connect(p);tail.onended=()=>{tail.disconnect();p.disconnect();out.disconnect();};tail.start(t);
}
export function useGameAudio(enabled:boolean,playing:boolean,levels:AudioLevels,event:string,discard:Card|null,roundKey:string,localActor:boolean){
  const nodes=useRef<Nodes|null>(null),last=useRef(''),prior=useRef<{card:Card|null;roundKey:string}>({card:null,roundKey:''}),latest=useRef({enabled,playing,levels});
  useEffect(()=>{latest.current={enabled,playing,levels};const n=nodes.current;if(n){const t=n.context.currentTime;n.master.gain.setTargetAtTime(enabled?levels.master:0,t,.04);n.effects.gain.setTargetAtTime(levels.effects,t,.04);n.ambient.gain.setTargetAtTime(playing?levels.ambient*.25:0,t,.2);}},[enabled,playing,levels]);
  useEffect(()=>{
    const activate=()=>{if(nodes.current||!latest.current.enabled)return;try{
      const context=new AudioContext(),master=context.createGain(),effects=context.createGain(),ambient=context.createGain();master.connect(context.destination);effects.connect(master);ambient.connect(master);
      const settings=latest.current;master.gain.value=settings.levels.master;effects.gain.value=settings.levels.effects;ambient.gain.value=settings.playing?settings.levels.ambient*.25:0;
      const noise=noiseBuffer(context,2),loop=context.createBufferSource(),filter=context.createBiquadFilter();loop.buffer=noise;loop.loop=true;filter.type='lowpass';filter.frequency.value=270;loop.connect(filter).connect(ambient);loop.start();nodes.current={context,master,effects,ambient,noise,loop};void context.resume().catch(()=>{});
    }catch{/* audio is optional */}};
    const visibility=()=>{const n=nodes.current;if(n){if(document.hidden)void n.context.suspend().catch(()=>{});else void n.context.resume().catch(()=>{});}};
    document.addEventListener('pointerdown',activate);document.addEventListener('keydown',activate);document.addEventListener('visibilitychange',visibility);
    return()=>{document.removeEventListener('pointerdown',activate);document.removeEventListener('keydown',activate);document.removeEventListener('visibilitychange',visibility);const n=nodes.current;if(n){n.loop.stop();void n.context.close();nodes.current=null;}};
  },[]);
  useEffect(()=>{
    const previous=prior.current;prior.current={card:discard,roundKey};
    const kind=discard&&previous.roundKey===roundKey?newSpecial(previous.card,discard):null;
    if(last.current===event&&!kind)return;last.current=event;
    const n=nodes.current;if(!n||!enabled||!event||!playing||n.context.state!=='running')return;
    if(kind){specialSound(n,kind,localActor);return;}
    const t=n.context.currentTime;
    if(/Partida iniciada|jogou|comprou|Desafio/i.test(event)){
      const source=n.context.createBufferSource(),filter=n.context.createBiquadFilter(),gain=n.context.createGain();source.buffer=n.noise;filter.type='highpass';filter.frequency.value=/comprou/i.test(event)?950:1400;
      gain.gain.setValueAtTime(.001,t);gain.gain.linearRampToValueAtTime(.36,t+.025);gain.gain.exponentialRampToValueAtTime(.001,t+.17);source.connect(filter).connect(gain).connect(n.effects);source.start(t,Math.random()*.6,.22);source.onended=()=>{source.disconnect();filter.disconnect();gain.disconnect();};
    }else if(/UNO|venceu|esqueceu/i.test(event)){
      const osc=n.context.createOscillator(),gain=n.context.createGain();osc.type='triangle';osc.frequency.setValueAtTime(420,t);osc.frequency.exponentialRampToValueAtTime(780,t+.13);gain.gain.setValueAtTime(.001,t);gain.gain.linearRampToValueAtTime(.08,t+.025);gain.gain.exponentialRampToValueAtTime(.001,t+.23);osc.connect(gain).connect(n.effects);osc.start();osc.stop(t+.25);osc.onended=()=>{osc.disconnect();gain.disconnect();};
    }
  },[event,enabled,playing,discard,roundKey,localActor]);
}
