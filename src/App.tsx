import {useCallback,useEffect,useMemo,useRef,useState} from 'react';
import {AnimatePresence,MotionConfig,motion} from 'motion/react';
import {readAudioLevels,useGameAudio,type AudioLevels} from './ui/audio';
import TableEffects,{PLAY_TIME} from './ui/TableEffects';
import DiscardImpact,{IMPACT_TIME} from './ui/DiscardImpact';
import {specialKind} from './ui/specialEvents';
import PublicRooms from './ui/PublicRooms';
import {ROOM_NAME_LIMIT} from './network/publicRooms';
import Avatar,{drawAvatar,isAvatar} from './ui/Avatar';
import AvatarPicker from './ui/AvatarPicker';
import {useEmotes} from './ui/useEmotes';
import TableSeats from './ui/TableSeats';
import HandTray from './ui/HandTray';
import HeroArt from './ui/HeroArt';
import {ArrowLeft,Check,ChevronRight,Copy,Globe2,HelpCircle,Home,Link2,MonitorSmartphone,RotateCcw,Settings2,ShieldCheck,Users,Volume2,VolumeX,Wifi} from 'lucide-react';
import Card from './ui/Card';
import {COLORS,DEFAULT_SETTINGS,legalPlay,newRound,step,view} from './game/engine';
import type {Emoji,SeriesLength} from './game/roomOptions';
import RoomOptions,{RoomRulesSummary} from './ui/RoomOptions';
import EmoteMenu from './ui/EmoteMenu';
import {botStep} from './game/bot';
import {getPracticeLobby,type PracticeRoom} from './game/practiceRooms';
import {usePracticeMatch} from './ui/usePracticeMatch';
import {Peer,createRoomCode,parseRoom,roomLink} from './network/peer';
import {selectSeats} from './network/seats';
import {ensureResumeToken,forgetSeat,readResumeToken} from './network/roomProfile';
import type {Action,Color,Game,GameView,Settings} from './game/types';
import type {Rematch,RoomMember,Wire} from './network/peer';
type Mode='bot'|'bot-room'|'local'|'online-host'|'online-guest';
type Screen='home'|'setup'|'signal'|'lobby'|'play'|'result'|'rules';
const COLOR_LABEL:Record<Color,string>={red:'Vermelho',yellow:'Amarelo',green:'Verde',blue:'Azul'};
const title='UNOP2P';
const SPECIAL_LABEL:Record<string,string>={skip:'Bloqueio',reverse:'Inversão',draw2:'+2 cartas',wild:'Troca de cor',draw4:'+4 cartas'};
const EMPTY_REMATCH:Rematch={ready:[],total:0,missing:0};
type Guest=RoomMember&{resumeToken?:string};
function savedAvatar(key:string){
  const value=localStorage.getItem(key);
  return value!==null&&isAvatar(Number(value))?Number(value):undefined;
}
function storeAvatar(key:string,value:number|undefined){
  if(value===undefined)localStorage.removeItem(key);else localStorage.setItem(key,String(value));
}
function actionLabel(value:string){return value.replace(/jogou (skip|reverse|draw2|wild|draw4)\./,(_,name:string)=>'jogou '+SPECIAL_LABEL[name]+'.');}
export default function App(){
 const [publicRoom,setPublicRoom]=useState(false);
 const [roomTitle,setRoomTitle]=useState('');
 const [practiceLobby]=useState(getPracticeLobby);
 const [practiceRoom,setPracticeRoom]=useState<PracticeRoom|null>(null);
 const practiceAvatars=useRef<number[]>([]);
 const [avatars]=useState(()=>{const first=drawAvatar();return [first,drawAvatar([first])];});
 const [myAvatar,setMyAvatar]=useState(()=>savedAvatar('unop2p_avatar'));
 const [localAvatar,setLocalAvatar]=useState(()=>savedAvatar('unop2p_local_avatar'));
 const [seriesLength,setSeriesLength]=useState<SeriesLength>(1);
 const [roomRules,setRoomRules]=useState<{settings:Settings;seriesLength:SeriesLength}|null>(null);
 const [rematch,setRematch]=useState<Rematch>(EMPTY_REMATCH);
 const readyPlayers=useRef(new Set<string>());
 const lineup=useRef<string[]>([]);
 const reserved=useRef(new Map<string,Guest>());
 const lastEmote=useRef(new Map<string,number>());
 const emotes=useEmotes();
const [members,setMembers]=useState<RoomMember[]>([]);const [myPlayer,setMyPlayer]=useState<string|null>(null);const [vote,setVote]=useState({voting:false,votes:0,needed:0});
 const guests=useRef(new Map<string,Guest>());const votes=useRef(new Set<string>());const voting=useRef(false);const startRound=useRef<()=>void>(()=>{});const seenPeers=useRef(new Map<string,number>());
const [audioLevels,setAudioLevels]=useState<AudioLevels>(readAudioLevels);const [audioOpen,setAudioOpen]=useState(false);useEffect(()=>{localStorage.setItem('unop2p_audio_levels',JSON.stringify(audioLevels));},[audioLevels]);
 const [screen,setScreen]=useState<Screen>(()=>parseRoom(location.href)?'setup':'home');const [mode,setMode]=useState<Mode>(()=>parseRoom(location.href)?'online-guest':'bot');const [name,setName]=useState(()=>localStorage.getItem('unop2p_name')??(parseRoom(location.href)?'Convidado':'Jogador 1'));const [opponent,setOpponent]=useState(()=>localStorage.getItem('unop2p_local_name')??'Jogador 2');const [settings,setSettings]=useState<Settings>({...DEFAULT_SETTINGS});const [game,setGame]=useState<Game|null>(null);const [remote,setRemote]=useState<GameView|null>(null);const [localTurn,setLocalTurn]=useState(false);const [privacy,setPrivacy]=useState(false);const [chosen,setChosen]=useState<string|null>(null);const [showColor,setShowColor]=useState(false);const [declareUno,setDeclareUno]=useState(false);const [message,setMessage]=useState('');const [sound,setSound]=useState(()=>localStorage.getItem('unop2p_sound')!=='off');const [connected,setConnected]=useState(false);const [room,setRoom]=useState(()=>parseRoom(location.href)||'');const [roomInput,setRoomInput]=useState(()=>parseRoom(location.href)||'');const [roomStatus,setRoomStatus]=useState('idle');const [roomError,setRoomError]=useState('');const [roomReady,setRoomReady]=useState(false);const peer=useRef<Peer|null>(null);const pendingAction=useRef(false);const gameRef=useRef<Game|null>(null);const seq=useRef(0);const seen=useRef(0);
 const invited=mode==='online-guest'&&!!parseRoom(location.href);
 const defaultRoomTitle=`Sala de ${name.trim().slice(0,24)||'Anfitrião'}`;
 const displayRoomTitle=roomTitle.trim()||defaultRoomTitle;
 const returningToRoom=screen==='setup'&&invited&&room&&!!readResumeToken(room);
 const host=mode!=='online-guest';const viewer=mode==='local'?(localTurn?'p1':'p0'):(host?'p0':myPlayer||'spectator');const state=useMemo(()=>host?(game?view(game,viewer):null):remote,[game,host,remote,viewer]);
function feedback(s:string){setMessage(s);window.setTimeout(()=>setMessage(current=>current===s?'':current),4500);}
useEffect(()=>{localStorage.setItem('unop2p_sound',sound?'on':'off');},[sound]);
useGameAudio(sound,screen==='play'||screen==='result',audioLevels,state?state.lastAction+':'+state.discard.id+':'+state.deckCount:'',state?.discard??null,state?mode+':'+state.round:'',!!state?.lastAction.startsWith((state.players.find(p=>p.id===viewer)?.name??'')+' jogou'));
 const sync=useCallback((next:Game)=>{gameRef.current=next;setGame(next);if(mode==='online-host'&&peer.current){for(const [id,member] of guests.current){try{peer.current.send({kind:'state',id:++seq.current,view:view(next,member.playerId||'spectator')},id);}catch{/* connection closed */}}}},[mode]);
 usePracticeMatch(practiceRoom,game,screen==='play'&&mode==='bot-room',sync,emotes.show);
const dispatch=useCallback((actor:string,action:Action)=>{if(mode==='online-guest'){if(pendingAction.current)return;try{if(!peer.current?.isOpen)throw Error('Conexão indisponível.');pendingAction.current=true;peer.current.send({kind:'action',id:++seq.current,action});setChosen(null);setShowColor(false);setDeclareUno(false);}catch(e){pendingAction.current=false;feedback((e as Error).message);}return;}const current=gameRef.current;if(!current)return;try{const next=step(current,actor,action);sync(next);setChosen(null);setShowColor(false);setDeclareUno(false);if(mode==='local'&&next.phase!=='finished'){const nextViewer=next.players[next.turn].id;setPrivacy(nextViewer!==actor);setLocalTurn(nextViewer==='p1');}}catch(e){feedback((e as Error).message);}},[mode,sync]);
useEffect(()=>{if(mode!=='bot'||!game||screen!=='play'||game.phase==='finished'||game.players[game.turn].id!=='p1')return;const timer=window.setTimeout(()=>{try{sync(botStep(game));}catch(e){feedback((e as Error).message);}},650);return ()=>clearTimeout(timer);},[mode,game,screen,sync]);
 useEffect(()=>{if(mode!=='online-guest'||!remote)return;setScreen(current=>remote.phase==='finished'&&current!=='play'?'result':'play');},[remote,mode]);
 const roundFinished=state?.phase==='finished';
 const lastCard=state?.discard.value;
 useEffect(()=>{
   if(!roundFinished||screen!=='play')return;
   const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
   const delay=lastCard!==undefined&&specialKind(lastCard)?PLAY_TIME+IMPACT_TIME:410;
   const timer=window.setTimeout(()=>setScreen('result'),reduced?0:delay);
   return ()=>window.clearTimeout(timer);
 },[lastCard,roundFinished,screen]);
 useEffect(()=>{localStorage.setItem('unop2p_name',name.trim());},[name]);
 useEffect(()=>{localStorage.setItem('unop2p_local_name',opponent.trim());},[opponent]);
 useEffect(()=>{storeAvatar('unop2p_avatar',myAvatar);},[myAvatar]);
 useEffect(()=>{storeAvatar('unop2p_local_avatar',localAvatar);},[localAvatar]);
useEffect(()=>()=>peer.current?.close(),[]);
 const publishRoster=useCallback((current:Game|null=gameRef.current)=>{
   const list:RoomMember[]=[{name:name.trim()||'Anfitrião',playerId:'p0',avatar:myAvatar??avatars[0]},...Array.from(guests.current.values(),({name,playerId,avatar})=>({name,playerId,avatar}))];
   const active=1+[...guests.current.values()].filter(member=>member.playerId!==null).length;
   const needed=Math.floor(active/2)+1;
   const info={voting:voting.current,votes:votes.current.size,needed};setMembers(list);setVote(info);
   const nextRematch:Rematch=current?.phase==='finished'?{ready:[...readyPlayers.current],total:active,missing:current.players.length-active}:EMPTY_REMATCH;
   setRematch(nextRematch);
   for(const [id,member] of guests.current){try{peer.current?.send({kind:'roster',id:++seq.current,members:list,viewer:member.playerId,...info,settings,seriesLength,rematch:nextRematch,roomTitle:displayRoomTitle},id);}catch{/* connection closed */}}
 },[avatars,displayRoomTitle,myAvatar,name,seriesLength,settings]);
 useEffect(()=>{
   if(mode==='online-host'&&game?.phase==='finished')publishRoster(game);
 },[game,mode,publishRoster]);
 function start(){beginRound(mode==='bot-room'?practiceRoom:null);}
 function startPractice(room:PracticeRoom){
   const taken=[myAvatar??avatars[0]];
   practiceAvatars.current=room.bots.map(()=>{
     const avatar=drawAvatar(taken);
     taken.push(avatar);
     return avatar;
   });
   if(invited)history.replaceState(null,'',location.pathname);
   setPracticeRoom(room);
   setMode('bot-room');
   beginRound(room);
 }
 function beginRound(simulation:PracticeRoom|null){
   const current=gameRef.current;
   let names=[name.trim()||'Jogador 1',mode==='bot'?'Bot':opponent.trim()||'Jogador 2'];
   let roundAvatars=[myAvatar??avatars[0],(mode==='local'?localAvatar:undefined)??avatars[1]];
   let previous=current;
   if(simulation){
     names=[names[0],...simulation.bots.map(bot=>bot.name)];
     roundAvatars=[roundAvatars[0],...practiceAvatars.current];
   }else if(mode==='online-host'){
     const entries=[...guests.current.entries()];
     const rotate=current?.phase==='finished'&&((current.seriesLength??1)===1||!!current.seriesWinner);
     const seated=entries.filter(([,member])=>member.playerId).sort((a,b)=>a[1].playerId!.localeCompare(b[1].playerId!));
     const selected=selectSeats([...seated,...entries.filter(([,member])=>!member.playerId)],rotate);
     if(!selected.length){feedback('Aguarde pelo menos mais um jogador.');return;}
     const nextLineup=selected.map(([id,member])=>member.resumeToken??id);
     if(nextLineup.length!==lineup.current.length||nextLineup.some((id,index)=>id!==lineup.current[index]))previous=null;
     lineup.current=nextLineup;
     reserved.current.clear();
     for(const member of guests.current.values())member.playerId=null;
     selected.forEach(([,member],i)=>{member.playerId='p'+(i+1);});
     names=[name.trim()||'Anfitrião',...selected.map(([,member])=>member.name)];
     roundAvatars=[myAvatar??avatars[0],...selected.map(([,member])=>member.avatar??0)];
     votes.current.clear();voting.current=false;
   }
   const next=newRound(names,settings,seriesLength,previous);
   next.players.forEach((player,index)=>{player.avatar=roundAvatars[index];});
   readyPlayers.current.clear();
   lastEmote.current.clear();
   emotes.clear();
   if(mode==='online-host'&&!simulation)publishRoster(next);
   sync(next);setPrivacy(mode==='local');setLocalTurn(false);setScreen('play');
 }
startRound.current=start;
function castVote(id:string){
  const member=id==='host'?{playerId:'p0'}:guests.current.get(id);
  if(!voting.current||!member?.playerId)return;
  votes.current.add(id);const active=1+[...guests.current.values()].filter(m=>m.playerId).length;
  if(votes.current.size>=Math.floor(active/2)+1){startRound.current();return;}
  publishRoster();
}
 function voteRestart(){if(mode==='online-host')castVote('host');else if(peer.current?.isOpen)peer.current.send({kind:'vote',id:++seq.current});}
 function setReady(playerId:string,ready:boolean){
   const current=gameRef.current;
   if(current?.phase!=='finished'||!current.players.some(player=>player.id===playerId))return;
   if(ready)readyPlayers.current.add(playerId);else readyPlayers.current.delete(playerId);
   const active=1+[...guests.current.values()].filter(member=>member.playerId).length;
   if(active===current.players.length&&current.players.every(player=>readyPlayers.current.has(player.id)))startRound.current();
   else publishRoster();
 }
 function toggleReady(){
   const ready=!rematch.ready.includes(viewer);
   if(mode==='online-host')setReady('p0',ready);
   else if(peer.current?.isOpen){
     try{peer.current.send({kind:'ready',id:++seq.current,ready});}catch{feedback('Conexão indisponível.');}
   }
 }
 function shareEmote(playerId:string,emoji:Emoji){
   const now=performance.now();
   if(now-(lastEmote.current.get(playerId)??-Infinity)<900)return;
   lastEmote.current.set(playerId,now);
   emotes.show(playerId,emoji);
   if(mode==='online-host'){
     for(const id of guests.current.keys()){
       try{peer.current?.send({kind:'reaction',id:++seq.current,playerId,emoji},id);}catch{/* connection closed */}
     }
   }
 }
 function sendEmote(emoji:Emoji){
   if(mode==='online-guest'){
     if(myPlayer&&peer.current?.isOpen){
       try{peer.current.send({kind:'react',id:++seq.current,emoji});}catch{feedback('Conexão indisponível.');}
     }
   }else shareEmote(viewer,emoji);
 }
 function reset(){forgetSeat(room);setRoomTitle('');setPracticeRoom(null);reserved.current.clear();lineup.current=[];readyPlayers.current.clear();lastEmote.current.clear();emotes.clear();setRoomRules(null);setRematch(EMPTY_REMATCH);guests.current.clear();votes.current.clear();voting.current=false;seenPeers.current.clear();setMembers([]);setMyPlayer(null);setVote({voting:false,votes:0,needed:0});peer.current?.close();peer.current=null;gameRef.current=null;setGame(null);setRemote(null);setConnected(false);setRoom('');setRoomInput('');setRoomStatus('idle');setRoomError('');setRoomReady(false);history.replaceState(null,'',location.pathname);setScreen('home');setPrivacy(false);setChosen(null);seen.current=0;seq.current=0;pendingAction.current=false;setShowColor(false);setDeclareUno(false);}
 function attach(p:Peer,asHost:boolean,roomCode:string){
  peer.current?.close();peer.current=p;pendingAction.current=false;setConnected(false);setRoomStatus('connecting');setRoomError('');setRoomReady(false);
  p.onStatus=(status,detail)=>{
    if(peer.current!==p)return;
    setRoomStatus(status);setRoomReady(asHost&&p.isRegistered);setRoomError(detail||'');
     if(status==='connected'&&!asHost){seen.current=0;pendingAction.current=false;setConnected(true);setScreen('lobby');p.send({kind:'hello',id:++seq.current,name:name.trim().slice(0,24)||'Convidado',avatar:myAvatar,resumeToken:ensureResumeToken(roomCode)});}
    else if(!asHost&&(status==='failed'||status==='disconnected')){setConnected(false);pendingAction.current=false;setShowColor(false);setChosen(null);}
  };
  p.onLeave=(id)=>{
    if(!asHost)return;
     const member=guests.current.get(id);
     guests.current.delete(id);seenPeers.current.delete(id);votes.current.delete(id);setConnected(guests.current.size>0);
     if(member?.playerId&&gameRef.current){
       if(member.resumeToken)reserved.current.set(member.resumeToken,member);
       readyPlayers.current.delete(member.playerId);
       if(gameRef.current.phase!=='finished'){
         voting.current=true;votes.current.clear();
         feedback('Um jogador saiu. Pode voltar à sala ou vocês podem votar para reiniciar.');
       }
     }
     publishRoster();
  };
  p.onMessage=(wire:Wire,id:string)=>{
    if(peer.current!==p)return;
    const last=asHost?(seenPeers.current.get(id)||0):seen.current;if(wire.id<=last)return;
    if(asHost)seenPeers.current.set(id,wire.id);else seen.current=wire.id;
    if(asHost&&wire.kind==='hello'){
      if(guests.current.has(id))return;
       const other=wire.name.trim().slice(0,24)||'Jogador';const current=gameRef.current;
       const token=wire.resumeToken;
       const previousConnection=token?[...guests.current].find(([,member])=>member.resumeToken===token):undefined;
       const returning=previousConnection?.[1]??(token?reserved.current.get(token):undefined);
       if(previousConnection){
         const previousId=previousConnection[0];
         guests.current.delete(previousId);votes.current.delete(previousId);seenPeers.current.delete(previousId);
         if(returning?.playerId)readyPlayers.current.delete(returning.playerId);
         p.disconnect(previousId);
       }
       if(token)reserved.current.delete(token);
       const taken=[myAvatar??avatars[0],...Array.from(guests.current.values(),member=>member.avatar),...(current?.players.map(player=>player.avatar)??[])];
       const member=returning??{name:other,playerId:null,avatar:isAvatar(wire.avatar)?wire.avatar:drawAvatar(taken),resumeToken:token};
       guests.current.set(id,member);setConnected(true);setRoomStatus('connected');
       if(returning?.playerId&&current?.players.every(player=>player.id==='p0'||[...guests.current.values()].some(guest=>guest.playerId===player.id))&&
          [...guests.current.values()].every(guest=>guest.playerId)){
         voting.current=false;votes.current.clear();
       }
       if(!returning&&current&&current.phase!=='finished'&&[...guests.current.values()].filter(guest=>guest.playerId).length<3){voting.current=true;votes.current.clear();feedback(other+' entrou para assistir. Vote para reiniciar.');}
       publishRoster();
       if(current){try{p.send({kind:'state',id:++seq.current,view:view(current,member.playerId??'spectator')},id);}catch{/* disconnected */}}
      else setScreen('lobby');
      return;
    }
     if(asHost&&wire.kind==='vote'){castVote(id);return;}
     if(asHost&&(wire.kind==='ready'||wire.kind==='react')){
       const playerId=guests.current.get(id)?.playerId;
       if(!playerId)return;
       if(wire.kind==='ready')setReady(playerId,wire.ready);
       else if(gameRef.current?.phase==='playing')shareEmote(playerId,wire.emoji);
       return;
     }
    if(asHost&&wire.kind==='action'){
      const actor=guests.current.get(id)?.playerId;const current=gameRef.current;if(!actor||!current)return;
      try{sync(step(current,actor,wire.action));}catch{try{p.send({kind:'state',id:++seq.current,view:view(current,actor)},id);}catch{/* disconnected */}}
    }
     if(!asHost&&wire.kind==='roster'){setRoomTitle(typeof wire.roomTitle==='string'?wire.roomTitle.trim().slice(0,ROOM_NAME_LIMIT):'');setMembers(wire.members);setMyPlayer(wire.viewer);setVote({votes:wire.votes,needed:wire.needed,voting:wire.voting});setRoomRules(wire.settings?{settings:wire.settings,seriesLength:wire.seriesLength??1}:null);setRematch(wire.rematch??EMPTY_REMATCH);}
     if(!asHost&&wire.kind==='reaction')emotes.show(wire.playerId,wire.emoji);
    if(!asHost&&wire.kind==='state'&&Array.isArray(wire.view.players)){pendingAction.current=false;setRemote(wire.view);}
  };
}
function beginRoom(asHost:boolean,code?:string){
  const next=code||(asHost?createRoomCode():parseRoom(roomInput));
  if(!next){feedback('Cole um convite válido ou digite o código da sala.');return;}
  setRoom(next);setRoomInput(next);setScreen('signal');
  if(!asHost)history.replaceState(null,'',roomLink(next));
   const p=new Peer();attach(p,asHost,next);
  void p.start(next,asHost).catch(()=>{if(peer.current===p){setRoomStatus('failed');setRoomError('Não foi possível abrir a conexão. Tente novamente.');}});
}
function retryRoom(){
  if(mode==='online-host'&&peer.current?.isRegistered&&!peer.current.isOpen){setScreen('signal');setRoomStatus('waiting');setRoomError('');setRoomReady(true);return;}
  beginRoom(mode==='online-host',room);
}
async function copy(value:string){try{await navigator.clipboard.writeText(value);feedback('Copiado para a área de transferência.');}catch{feedback('Selecione e copie o texto manualmente.');}}
 const self=state?.players.find(p=>p.id===viewer);const myTurn=state?.turn===viewer;const isChallenge=state?.phase==='challenge'&&state.challenge?.victim===viewer;
const modalOpen=screen==='play'&&(showColor||isChallenge||privacy||((mode==='online-host'||mode==='online-guest')&&!connected));
useEffect(()=>{if(!modalOpen)return;const dialogs=document.querySelectorAll<HTMLElement>('.dialog');const dialog=dialogs[dialogs.length-1];if(!dialog)return;const before=document.activeElement as HTMLElement|null;const focusable=()=>Array.from(dialog.querySelectorAll<HTMLButtonElement>('button:not(:disabled)'));focusable()[0]?.focus();const handle=(e:KeyboardEvent)=>{if(e.key==='Escape'&&showColor){setShowColor(false);setChosen(null);}if(e.key!=='Tab')return;const buttons=focusable();const first=buttons[0],last=buttons[buttons.length-1];if(e.shiftKey&&document.activeElement===first){e.preventDefault();last?.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus();}};document.addEventListener('keydown',handle);return()=>{document.removeEventListener('keydown',handle);if(before?.isConnected)before.focus();};},[modalOpen,showColor,isChallenge,privacy,connected]);
const canPlay=(c:GameView['hand'][number])=>{if(!state||!myTurn||state.phase!=='playing')return false;if(mode==='online-guest'){if(state.pendingDraw)return !!state.settings?.stacking&&c.value==='draw2'&&state.discard.value==='draw2';return c.color===null||c.color===state.activeColor||c.value===state.discard.value;}return game?legalPlay(game,c):false;};
function actPlay(color?:Color){if(!chosen)return;dispatch(viewer,{type:'play',cardId:chosen,color,callUno:declareUno});}
function chooseCard(id:string){const c=state?.hand.find(card=>card.id===id);if(!c||modalOpen||!canPlay(c))return;setChosen(c.id);if(c.color===null)setShowColor(true);else dispatch(viewer,{type:'play',cardId:c.id,callUno:declareUno});}
 const playableCount=state?.hand.filter(canPlay).length??0;
 const canDraw=myTurn&&state?.phase==='playing'&&!modalOpen;
 const lobbyRules=mode==='online-host'?{settings,seriesLength}:roomRules;
 return <MotionConfig reducedMotion="user"><div className={screen==='play'?'app play-app':'app'}>
 <header className="topbar"><button className="brand" onClick={reset}><span className="brand-mark" aria-hidden="true">✦</span>{title}</button><div className="top-actions"><button className="icon-button audio-setting-toggle" aria-label="Configurações de áudio" aria-expanded={audioOpen} onClick={()=>setAudioOpen(!audioOpen)}><Settings2 size={18}/></button><button className="icon-button" aria-label="Ativar ou desativar som" aria-pressed={sound} title={sound?'Desativar som':'Ativar som'} onClick={()=>setSound(!sound)}>{sound?<Volume2 size={18}/>:<VolumeX size={18}/>}</button>{screen!=='home'&&<button className="icon-button" aria-label="Voltar ao menu" onClick={reset}><Home size={18}/></button>}</div>{audioOpen&&<div className="audio-settings"><strong>Áudio</strong>{([['master','Volume geral'],['effects','Efeitos'],['ambient','Ambiente']] as const).map(([key,label])=><label key={key}>{label}<input type="range" min={0} max={100} value={Math.round(audioLevels[key]*100)} onChange={e=>setAudioLevels(current=>({...current,[key]:Number(e.target.value)/100}))}/></label>)}<button className="secondary" onClick={()=>setAudioOpen(false)}>Fechar</button></div>}</header>
 {screen==='home'&&<main className="landing"><div className="hero-copy"><h1>A mesa é sua.</h1><p>Jogue cartas com amigos online, divida o dispositivo ou pratique contra o bot.</p><div className="hero-buttons"><button className="primary" onClick={()=>{setMode('online-host');setScreen('setup');}}>Jogar com amigos <ChevronRight size={20}/></button><button className="secondary" onClick={()=>{setMode('bot');setScreen('setup');}}>Jogar contra o bot</button></div><button className="text-link" onClick={()=>{setMode('local');setScreen('setup');}}><Users size={17}/> Dois jogadores no mesmo dispositivo</button></div><HeroArt/><div className="bottom-note landing-note"><span><ShieldCheck size={16}/> Sem conta, sem anúncios e sem armazenar suas partidas em servidores.</span><span className="presence-count"><span className="status-dot"/>{practiceLobby.online} online</span></div></main>}
 {screen==='setup'&&<main className="center-layout setup-layout"><div className="panel setup-panel"><button className="back-link" onClick={reset}><ArrowLeft size={16}/> Voltar</button><h2>{mode==='bot'?'Jogar contra o bot':mode==='local'?'Partida local':mode==='online-guest'?'Entrar na sala':'Jogar com amigos'}</h2><label className="field-label">Seu nome<input maxLength={24} value={name} onChange={e=>setName(e.target.value)}/></label><AvatarPicker id={myAvatar} fallback={avatars[0]} label="Seu avatar" onChange={setMyAvatar}/>{mode==='local'&&<><label className="field-label">Nome do segundo jogador<input maxLength={24} value={opponent} onChange={e=>setOpponent(e.target.value)}/></label><AvatarPicker id={localAvatar} fallback={avatars[1]} label="Avatar do segundo jogador" onChange={setLocalAvatar}/></>}
{mode.startsWith('online')&&!invited&&<div className="mode-options"><button className={mode==='online-host'?'selected-option':''} onClick={()=>setMode('online-host')}><Globe2 size={18}/> Criar</button><button className={mode==='online-guest'?'selected-option':''} onClick={()=>setMode('online-guest')}><Link2 size={18}/> Entrar</button></div>}
 {mode==='online-host'&&<><label className="field-label">Nome da sala (opcional)<input value={roomTitle} maxLength={ROOM_NAME_LIMIT} placeholder={defaultRoomTitle} onChange={e=>setRoomTitle(e.target.value)}/></label><label className="public-toggle"><input type="checkbox" checked={publicRoom} onChange={e=>setPublicRoom(e.target.checked)}/> Mostrar sala publicamente</label></>}
 {mode==='online-guest'&&!invited&&<label className="field-label">Convite ou código da sala<input value={roomInput} onChange={e=>setRoomInput(e.target.value)} placeholder="Cole o link que recebeu" autoComplete="off" autoCapitalize="none" spellCheck={false}/></label>}{mode!=='online-guest'&&<RoomOptions settings={settings} seriesLength={seriesLength} onSettings={setSettings} onSeries={setSeriesLength}/>}
 <button className="primary full" disabled={mode==='online-guest'&&!parseRoom(roomInput)} onClick={()=>mode.startsWith('online')?beginRoom(mode==='online-host'):start()}>{mode==='online-host'?'Criar sala':mode==='online-guest'?(returningToRoom?'Voltar à sala':'Entrar na sala'):'Começar partida'} <ChevronRight size={18}/></button></div>{mode.startsWith('online')&&<PublicRooms advertisement={null} practice={practiceLobby.rooms} online={practiceLobby.online} onPractice={startPractice} onJoin={(code)=>{setMode('online-guest');beginRoom(false,code);}}/>}</main>}
 {mode==='online-host'&&publicRoom&&roomReady&&['signal','lobby','play','result'].includes(screen)&&<PublicRooms advertisement={{code:room,name:displayRoomTitle,players:Math.min(4,Math.max(1,members.length)),playing:screen==='play'}}/>}
 {screen==='signal'&&<main className="center-layout"><div className="panel signal-panel"><button className="back-link" onClick={reset}><ArrowLeft size={16}/> Sair da sala</button><span className="eyebrow"><Wifi size={15}/> Partida online</span><h2>{mode==='online-host'?'Convide alguém':'Entrando na sala'}</h2>
{mode==='online-host'&&roomReady?<><p className="muted">Envie o link. Assim que a outra pessoa entrar, vocês podem começar.</p><div className="share-box"><label className="field-label">Link da sala<input readOnly value={roomLink(room)} onFocus={e=>e.target.select()}/></label><button className="primary full" onClick={()=>void copy(roomLink(room))}><Copy size={18}/> Copiar link</button>{typeof navigator.share==='function'&&<button className="secondary full" onClick={()=>void navigator.share({title:'Jogar UNOP2P',url:roomLink(room)}).catch(()=>{})}><Link2 size={18}/> Compartilhar</button>}</div></>:<p className="muted">{mode==='online-host'?(roomStatus==='failed'?'Não foi possível abrir a sala.':'Criando seu convite…'):(roomStatus==='failed'?'Não foi possível entrar nesta sala.':'Aguarde enquanto conectamos você ao anfitrião.')}</p>}
<div className="connection-status" role="status"><span className={roomStatus==='failed'?'status-dot offline':'status-dot'}/>{roomStatus==='failed'?'Não foi possível conectar':roomStatus==='waiting'?'Aguardando jogador…':roomStatus==='disconnected'?'Conexão interrompida':'Conectando…'}</div>{roomError&&<p className="fineprint">{roomError}</p>}{(roomStatus==='failed'||roomStatus==='disconnected')&&<button className="secondary full" onClick={retryRoom}>Tentar novamente</button>}<p className="fineprint">Mantenha esta página aberta. O convite funciona enquanto a sala estiver ativa.</p></div></main>}
 {screen==='lobby'&&<main className="center-layout"><div className="panel lobby-panel"><span className="eyebrow"><Check size={15}/> Sala conectada</span><h2>Sala pronta!</h2><p className="muted">Até quatro pessoas jogam. Quem chegar depois pode assistir enquanto aguarda uma vaga.</p>
   {(mode==='online-host'||roomTitle)&&<p className="room-title"><strong>{mode==='online-host'?displayRoomTitle:roomTitle}</strong></p>}
   {lobbyRules&&<RoomRulesSummary {...lobbyRules}/>}
   <ul className="lobby-roster">{members.map((member,i)=><li className="lobby-person" key={i}><Avatar id={member.avatar} fallback={i}/><strong>{member.name}</strong><span className="ready">{i===0?'Anfitrião':'Convidado'}</span></li>)}</ul>
   {mode==='online-host'&&<><label className="field-label">Link da sala<input readOnly value={roomLink(room)} onFocus={e=>e.target.select()}/></label><button className="secondary full" onClick={()=>void copy(roomLink(room))}>Copiar convite</button></>}
   {!connected?<><p className="muted">Conexão interrompida.</p><button className="primary full" onClick={retryRoom}>Reconectar</button></>:mode==='online-guest'?<p className="muted">Conectado. Aguardando o anfitrião iniciar a rodada...</p>:<button className="primary full" onClick={start}>Iniciar partida <ChevronRight size={18}/></button>}
 </div></main>}
 {screen==='play'&&state&&<main className="play-layout" data-table>
   {vote.voting&&<div className="restart-vote" role="status"><div><strong>Votação de reinício</strong><span>Reiniciar para incluir quem está aguardando? {vote.votes}/{vote.needed} votos</span></div>{(mode==='online-host'||myPlayer)&&<button className="secondary" onClick={voteRestart}>Votar para reiniciar</button>}</div>}
   <div className="play-status"><div className="tiny-label"><span className={connected||!mode.startsWith('online')?'status-dot':'status-dot offline'}/>{mode.startsWith('online')?(connected?'P2P conectado':'Conexão perdida'):mode==='bot-room'?practiceRoom?.name:mode==='bot'?'Contra o bot':'Partida local'}</div><div className="tiny-label round-status">{state.seriesLength&&state.seriesLength!==1&&<span className="live-score" title={state.players.map(player=>`${player.name}: ${state.wins?.[player.id]??0}`).join(', ')}>Melhor de {state.seriesLength} · {state.players.map(player=>state.wins?.[player.id]??0).join('–')}</span>}<span className="round-tag">RODADA {state.round}</span></div></div>
   <TableEffects state={state} viewer={viewer} enabled={!privacy}>{(reactions,impact)=><>
   <div className="table-stage">
     <TableSeats players={state.players} turn={state.turn} viewer={viewer} reactions={reactions} emotes={emotes.emotes}/>
     <div className="board">
       <div className="board-top">
         <div className={'turn-banner '+(myTurn&&!roundFinished?'is-mine':'')} role="status"><span className="turn-indicator"/>{roundFinished?'Fim da rodada':myTurn?'Sua vez':'Vez de '+(state.players.find(p=>p.id===state.turn)?.name||'outro jogador')}</div>
         <div className="current-color">Cor ativa <span className={'color-dot '+state.activeColor}/>{COLOR_LABEL[state.activeColor]}</div>
       </div>
       <div className="board-cards">
         <div className="pile-wrapper"><div className="deck-stack" data-deck><Card back onClick={()=>dispatch(viewer,{type:'draw'})} disabled={!canDraw}/>{state.pendingDraw>0&&<span className="penalty-badge">+{state.pendingDraw}</span>}</div><span>Monte ({state.deckCount})</span></div>
         <div className="pile-wrapper"><div className="discard-stack" data-discard data-value={state.discard.value} data-impact={impact?.kind}>
           <Card key={`card-${state.discard.id}`} card={state.discard}/>
           {impact&&<DiscardImpact key={`impact-${impact.cardId}`} {...impact}/>}
         </div><span>Descarte</span></div>
       </div>
       <div className="board-log">
         <div className="last-action" role="status">{actionLabel(state.lastAction)}</div>
         {!!state.history?.length&&<details className="table-history"><summary>Histórico</summary><ol>{state.history.map((entry,index)=><li key={index}>{actionLabel(entry)}</li>)}</ol></details>}
       </div>
     </div>
   </div>
   {self?<HandTray
     canPlay={myTurn}
     identity={<div className="your-badge"><Avatar id={self.avatar} fallback={state.players.indexOf(self)} reaction={reactions[self.id]} emoji={emotes.emotes[self.id]}/><div className="seat-name"><strong>Sua mão</strong><span className="hand-detail-wide">{self.name} · {self.count} {self.count===1?'carta':'cartas'}</span><span className="hand-detail-compact">{self.count} {self.count===1?'carta':'cartas'}{myTurn&&!roundFinished?` · ${playableCount} ${playableCount===1?'jogável':'jogáveis'}`:''}</span></div></div>}
     hint={roundFinished?'Rodada encerrada.':myTurn?(isChallenge?'Resolva o desafio para continuar.':playableCount?`${playableCount} ${playableCount===1?'carta disponível':'cartas disponíveis'} para jogar.`:'Sem cartas jogáveis. Compre no monte.'):'Aguarde sua vez.'}
     cards={(!privacy||mode!=='local'?state.hand:[]).map((c,i)=><motion.div key={c.id} layout="position" className={'hand-slot '+(canPlay(c)?'playable':'unavailable')} data-card-id={c.id} transition={{layout:{type:'spring',stiffness:420,damping:33}}} style={{'--fan':`${(i-(state.hand.length-1)/2)*Math.min(2.2,18/state.hand.length)}deg`} as React.CSSProperties}><Card card={c} selected={chosen===c.id} disabled={!canPlay(c)} onClick={()=>chooseCard(c.id)}/></motion.div>)}
     actions={!roundFinished&&<>
       <button className="primary hand-purchase" disabled={!canDraw} onClick={()=>dispatch(viewer,{type:'draw'})}>Comprar{state.pendingDraw?` +${state.pendingDraw}`:''}</button>
       {(state.settings?.drawToMatch??settings.drawToMatch)&&myTurn&&<button className="secondary" disabled={modalOpen||state.phase!=='playing'} onClick={()=>dispatch(viewer,{type:'pass'})}>Passar</button>}
       <button className={'uno-button '+(declareUno?'declared':'')} aria-pressed={declareUno} disabled={modalOpen||state.hand.length!==1&&state.hand.length!==2} onClick={()=>{setDeclareUno(true);if(state.hand.length===1)dispatch(viewer,{type:'uno'});}}>{declareUno?'UNO ✓':'UNO!'}</button>
       {state.unoWindow&&state.unoWindow!==viewer&&<button className="secondary" disabled={modalOpen} onClick={()=>dispatch(viewer,{type:'catch',target:state.unoWindow!})}>Contestar UNO</button>}
       {state.phase==='playing'&&!modalOpen&&<EmoteMenu onReact={sendEmote}/>}
     </>}
   />:<div className="hand-area spectator-dock"><div className="hand-toolbar"><strong>Você está assistindo</strong></div></div>}
   </>}</TableEffects>
   {isChallenge&&<div className="modal-backdrop"><div className="dialog" role="dialog" aria-modal="true" aria-label="Desafio +4"><h2>Desafio +4</h2><p>Seu adversário jogou +4. Você pode desafiar a legalidade ou comprar quatro cartas.</p><div className="dialog-actions"><button className="secondary" onClick={()=>dispatch(viewer,{type:'challenge',challenge:false})}>Comprar +4</button><button className="primary" onClick={()=>dispatch(viewer,{type:'challenge',challenge:true})}>Desafiar</button></div></div></div>}
   {showColor&&<div className="modal-backdrop"><div className="dialog" role="dialog" aria-modal="true" aria-label="Escolha uma cor"><h2>Escolha uma cor</h2><p>Qual cor continua a rodada?</p><div className="color-choices">{COLORS.map(c=><button key={c} className={'color-choice '+c} onClick={()=>actPlay(c)} aria-label={'Escolher '+COLOR_LABEL[c]}><span>{COLOR_LABEL[c]}</span></button>)}</div><button className="back-link" onClick={()=>{setShowColor(false);setChosen(null);}}>Cancelar</button></div></div>}
   {(mode==='online-host'||mode==='online-guest')&&!connected&&<div className="modal-backdrop"><div className="dialog" role="dialog" aria-modal="true" aria-label="Conexão interrompida"><Wifi size={32}/><h2>Conexão interrompida</h2><p>{mode==='online-host'?'Aguarde seu convidado retornar pelo mesmo link.':'Tente voltar para a mesma sala.'}</p><button className="primary full" onClick={retryRoom}>{mode==='online-host'?'Ver convite':'Reconectar'}</button></div></div>}
   {mode==='local'&&privacy&&<div className="modal-backdrop privacy"><div className="dialog" role="dialog" aria-modal="true" aria-label="Passe o dispositivo"><MonitorSmartphone size={38}/><h2>Passe o dispositivo</h2><p>Agora é a vez de {state.players.find(p=>p.id===state.turn)?.name}. As cartas estão protegidas até a confirmação.</p><button className="primary full" onClick={()=>setPrivacy(false)}>Estou pronto para jogar</button></div></div>}
 </main>}
 {screen==='result'&&state&&<main className="center-layout"><div className="panel result-panel">
   <div className="victory-effects" aria-hidden="true">{Array.from({length:28},(_,i)=><i key={i} style={{'--angle':`${i*360/28}deg`,'--distance':`${80+(i%4)*35}px`,'--delay':`${i%5*45}ms`,'--piece':['var(--yellow)','var(--green)','var(--pink)','var(--blue)'][i%4]} as React.CSSProperties}/>)}</div>
   <span className="confetti" aria-hidden="true">✦</span>
   <h2>{state.players.find(p=>p.id===(state.seriesWinner??state.winner))?.name||'Jogador'} venceu{state.seriesWinner?' a série':''}!</h2>
   {state.seriesLength&&state.seriesLength!==1&&<p>Melhor de {state.seriesLength}</p>}
   <div className="scoreboard">{[...state.players].sort((a,b)=>(state.wins?.[b.id]??0)-(state.wins?.[a.id]??0)).map((p,i)=><div key={p.id}>
     <Avatar id={p.avatar} fallback={i}/><span>{p.name}{rematch.ready.includes(p.id)&&<small className="score-ready">Pronto pra revanche</small>}</span>
     <strong>{state.wins?.[p.id]??0} {(state.wins?.[p.id]??0)===1?'vitória':'vitórias'}<small>{state.scores[p.id]||0} pts</small></strong>
   </div>)}</div>
   {mode.startsWith('online')?<>
     <p role="status">{rematch.missing>0?`Aguardando ${rematch.missing} ${rematch.missing===1?'pessoa voltar':'pessoas voltarem'} à sala.`:rematch.total>0?`${rematch.ready.length}/${rematch.total} prontos pra revanche.`:'Aguardando a próxima rodada.'}</p>
     {self&&rematch.total>0&&<button className="primary full" aria-pressed={rematch.ready.includes(viewer)} disabled={mode==='online-guest'&&!connected} onClick={toggleReady}><RotateCcw size={18}/>{rematch.ready.includes(viewer)?'Cancelar confirmação':state.seriesWinner?'Pronto pra nova série':'Pronto pra revanche'}</button>}
     {mode==='online-host'&&rematch.missing>0&&<><button className="secondary full" onClick={()=>void copy(roomLink(room))}>Copiar convite</button>{rematch.total>1&&<button className="secondary full" onClick={start}>Nova rodada com quem ficou</button>}</>}
     {mode==='online-guest'&&!connected&&<button className="secondary full" onClick={retryRoom}>Reconectar</button>}
   </>:<button className="primary full" onClick={start}><RotateCcw size={18}/>{state.seriesWinner?'Nova série':'Nova rodada'}</button>}
   <button className="secondary full" onClick={reset}>Voltar ao menu</button>
 </div></main>}
{screen==='rules'&&<main className="center-layout"><div className="panel"><button className="back-link" onClick={()=>setScreen('home')}><ArrowLeft size={16}/> Voltar</button><h2>Como jogar</h2><p>Combine a carta do centro por cor ou número/símbolo. O primeiro a esvaziar a mão vence.</p><p>Bloqueio perde uma vez; inversão funciona como bloqueio em partidas de duas pessoas; +2 obriga comprar e perder a vez. Coringa troca a cor ativa; +4 só é legal quando você não tem carta da cor ativa.</p><p>Declare UNO quando ficar com apenas uma carta. Se esquecer e for contestado a tempo, compra duas cartas.</p></div></main>}
{screen==='home'&&<footer className="footer"><button onClick={()=>setScreen('rules')}><HelpCircle size={16}/> Como jogar</button><span>Feito para jogar junto, mesmo de longe.</span></footer>}
<AnimatePresence>{!!message&&<motion.div key={message} className="toast" role="status" initial={{opacity:0,y:14}} animate={{opacity:1,y:0}} exit={{opacity:0,y:10}}>{message}</motion.div>}</AnimatePresence></div></MotionConfig>}
