import {useEffect,useRef} from 'react';
import {practiceDecision,practiceReaction} from '../game/practiceBot';
import {ROUND_START,step} from '../game/engine';
import type {Game} from '../game/types';
import type {PracticeRoom} from '../game/practiceRooms';
import type {Emoji} from '../game/roomOptions';

export function usePracticeMatch(room:PracticeRoom|null,game:Game|null,enabled:boolean,sync:(game:Game)=>void,show:(playerId:string,emoji:Emoji)=>void){
  const previous=useRef<Game|null>(null);
  const lastReaction=useRef(0);

  useEffect(()=>{
    if(!room||!enabled||!game||game.phase==='finished')return;
    const bot=room.bots[game.turn-1];
    if(!bot)return;
    const decision=practiceDecision(game,bot.style);
    const timer=window.setTimeout(()=>{
      const player=game.players[game.turn];
      sync(step(game,player.id,decision.action));
    },decision.delay);
    return ()=>window.clearTimeout(timer);
  },[room,game,enabled,sync]);

  useEffect(()=>{
    const before=previous.current;
    previous.current=enabled&&room?game:null;
    if(!enabled||!room||!game||!before||game.lastAction===ROUND_START){
      lastReaction.current=0;
      return;
    }
    if(before===game||Date.now()-lastReaction.current<2200)return;
    const reaction=practiceReaction(before,game);
    if(!reaction)return;
    const timer=window.setTimeout(()=>{
      lastReaction.current=Date.now();
      show(reaction.playerId,reaction.emoji);
    },430+Math.random()*380);
    return ()=>window.clearTimeout(timer);
  },[room,game,enabled,show]);
}
