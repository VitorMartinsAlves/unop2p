import {useEffect,useRef} from 'react';
export type AudioLevels={master:number;effects:number;ambient:number};
export const DEFAULT_AUDIO:AudioLevels={master:.7,effects:.7,ambient:.22};
export function readAudioLevels():AudioLevels{
  try{const a=JSON.parse(localStorage.getItem('unop2p_audio_levels')||'null');if(a&&[a.master,a.effects,a.ambient].every(n=>typeof n==='number'&&n>=0&&n<=1))return a;}catch{/* fallback */}
  return DEFAULT_AUDIO;
}
type Nodes={context:AudioContext;master:GainNode;effects:GainNode;ambient:GainNode;noise:AudioBuffer;loop:AudioBufferSourceNode};
function noiseBuffer(context:AudioContext,seconds:number){const b=context.createBuffer(1,Math.ceil(context.sampleRate*seconds),context.sampleRate),d=b.getChannelData(0);let brown=0;for(let i=0;i<d.length;i++){brown=.94*brown+.06*(Math.random()*2-1);d[i]=brown;}return b;}
export function useGameAudio(enabled:boolean,playing:boolean,levels:AudioLevels,event:string){
  const nodes=useRef<Nodes|null>(null),last=useRef(''),latest=useRef({enabled,playing,levels});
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
    if(last.current===event)return;last.current=event;
    const n=nodes.current;if(!n||!enabled||!event||!playing||n.context.state!=='running')return;
    const t=n.context.currentTime;
    if(/Partida iniciada|jogou|comprou|Desafio/i.test(event)){
      const source=n.context.createBufferSource(),filter=n.context.createBiquadFilter(),gain=n.context.createGain();source.buffer=n.noise;filter.type='highpass';filter.frequency.value=/comprou/i.test(event)?950:1400;
      gain.gain.setValueAtTime(.001,t);gain.gain.linearRampToValueAtTime(.36,t+.025);gain.gain.exponentialRampToValueAtTime(.001,t+.17);source.connect(filter).connect(gain).connect(n.effects);source.start(t,Math.random()*.6,.22);source.onended=()=>{source.disconnect();filter.disconnect();gain.disconnect();};
    }else if(/UNO|venceu|esqueceu/i.test(event)){
      const osc=n.context.createOscillator(),gain=n.context.createGain();osc.type='triangle';osc.frequency.setValueAtTime(420,t);osc.frequency.exponentialRampToValueAtTime(780,t+.13);gain.gain.setValueAtTime(.001,t);gain.gain.linearRampToValueAtTime(.08,t+.025);gain.gain.exponentialRampToValueAtTime(.001,t+.23);osc.connect(gain).connect(n.effects);osc.start();osc.stop(t+.25);osc.onended=()=>{osc.disconnect();gain.disconnect();};
    }
  },[event,enabled,playing]);
}
