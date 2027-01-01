import type {CSSProperties} from 'react';
import type {Emoji} from '../game/roomOptions';
import AnimatedEmote from './AnimatedEmote';

export const avatarColors=['Amarelo','Rosa','Verde','Azul','Laranja','Turquesa'];
export const avatarFaces=['Gato','Robô','Estrela','Fantasma'];
const palette = ['#ffd63d', '#ff9fc3', '#a7ed7c', '#a8bcff', '#ffb06b', '#b6edee'];
const avatarCount = palette.length * avatarFaces.length;

export function isAvatar(id:unknown):id is number{
  return typeof id==='number'&&Number.isInteger(id)&&id>=0&&id<avatarCount;
}

export function drawAvatar(taken: readonly (number | undefined)[] = []) {
  const available = Array.from({length: avatarCount}, (_, index) => index).filter(index => !taken.includes(index));
  const used = taken.filter((id): id is number => id !== undefined);
  const distinct = available.filter(index => used.every(id =>
    id % palette.length !== index % palette.length &&
    Math.floor(id / palette.length) !== Math.floor(index / palette.length)
  ));
  const choices = distinct.length ? distinct : available;
  return choices[Math.floor(Math.random() * choices.length)];
}

export default function Avatar({id, fallback = 0, reaction, emoji}: {id?: number; fallback?: number; reaction?:AvatarReaction;emoji?:{value:Emoji;key:number}}) {
  const index = isAvatar(id) ? id : fallback % avatarCount;
  const face = Math.floor(index / palette.length);

  const faceDetails=[
    'M16 22v2m12-2v2m-9 4 3 2 3-2',
    'M14 21h4v4h-4zm12 0h4v4h-4zm-8 9h8',
    'M17 21v2m10-2v2m-8 4q3 4 6 0',
    'M16 22l4-2m4 0 4 2m-8 6q2-3 4 0',
  ];
  const expression=reaction?.kind==='penalty'||reaction?.kind==='blocked'
    ? 'M15 22l5-2m4 0 5 2m-10 8q3-5 6 0'
    : reaction?.kind==='draw'
      ? 'M16 20v4m12-4v4m-9 5a3 3 0 1 0 6 0 3 3 0 0 0-6 0z'
      : 'M15 23q2-5 4 0m6 0q2-5 4 0m-11 4q4 7 8 0';

  return (
    <span className="avatar-frame" data-reaction={reaction?.kind} aria-hidden="true" style={{'--react-delay':`${reaction?.delay??0}ms`} as CSSProperties}>
      <svg key={reaction?.key??'idle'} className="avatar" data-avatar={index} viewBox="0 0 44 44" fill="none" style={{backgroundColor: palette[index % palette.length]}}>
      <g stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round">
        {face === 0 && <>
          <path d="M10 17l5-9 4 5m6 0 4-5 5 9M9 22c0-7 5-10 13-10s13 3 13 10v4c0 7-5 10-13 10S9 33 9 26z" />
          <path d="M9 26l5 1m21-1-5 1" />
        </>}
        {face === 1 && <>
          <path d="M22 6v6M12 13h20l5 7v10l-5 5H12l-5-5V20zM4 22h3m30 0h3" />
        </>}
        {face === 2 && <>
          <path d="M22 5l5 10 11 3-7 8 1 12-10-5-10 5 1-12-7-8 11-3z" />
        </>}
        {face === 3 && <>
          <path d="M10 29V20a12 12 0 0 1 24 0v15l-6-3-6 4-6-4-6 3z" />
          <path d="M6 12l-2-2m33 2 3-2" />
        </>}
        <path className="avatar-face" d={faceDetails[face]} />
        {reaction&&<path className="avatar-expression" d={expression} />}
      </g>
      </svg>
      {reaction?.badge&&<span key={`reaction-${reaction.key}`} className="avatar-reaction-badge">{reaction.badge}</span>}
      {emoji&&<AnimatedEmote key={`emoji-${emoji.key}`} value={emoji.value}/>}
    </span>
  );
}
export type AvatarReaction = {key:number;kind:'play'|'special'|'draw'|'penalty'|'blocked';delay:number;badge?:string};
