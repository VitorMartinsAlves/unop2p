import type {Emoji} from '../game/roomOptions';

const hand='M8 25c-1-3 0-5 2-5l3 3V12c0-2 3-2 3 0v6-9c0-2 3-2 3 0v9-7c0-2 3-2 3 0v8-4c0-2 3-2 3 0v11c0 7-5 10-10 9-3-1-5-4-7-10Z';

export default function AnimatedEmote({value}:{value:Emoji}){
  return <span className="avatar-emoji">
    <span className="sr-only">{value}</span>
    <svg viewBox="0 0 40 40" aria-hidden="true" stroke="#231925" strokeWidth="1.7" strokeLinejoin="round" strokeLinecap="round">
      {value==='👀'&&<g className="emote-blink">
        <ellipse cx="12" cy="20" rx="8.5" ry="12" fill="#fff9ea"/><ellipse cx="29" cy="20" rx="8" ry="12" fill="#fff9ea"/>
        <g className="emote-pupils" fill="#231925" stroke="none"><ellipse cx="14" cy="21" rx="3.5" ry="6"/><ellipse cx="31" cy="21" rx="3.5" ry="6"/></g>
      </g>}
      {value==='😂'&&<>
        <g className="emote-laugh">
          <circle cx="20" cy="20" r="15.5" fill="#ffd63d"/>
          <path d="m10 17 4-3 4 3m4 0 4-3 4 3" fill="none"/>
          <path d="M11 22q9 3 18 0c-1 11-17 11-18 0Z" fill="#231925"/>
          <path d="M14 25q6 2 12 0" fill="none" stroke="#fff9ea"/>
        </g>
        <path className="emote-tear tear-left" d="M8 19q-10 8-3 10c4 0 5-6 3-10Z" fill="#8de5ff"/>
        <path className="emote-tear tear-right" d="M32 19q10 8 3 10c-4 0-5-6-3-10Z" fill="#8de5ff"/>
      </>}
      {value==='😤'&&<>
        <g className="emote-huff">
          <circle cx="20" cy="19" r="15" fill="#ffae75"/>
          <path d="m11 13 6 4m12-4-6 4m-9 2v2m12-2v2m-10 7q4-4 8 0" fill="none"/>
        </g>
        <g fill="#fff9ea"><path className="emote-steam steam-left" d="M13 25c-2-2-7-2-7 1-4 1-4 7 1 7 0 4 6 4 7 0 3 0 4-5-1-8Z"/><path className="emote-steam steam-right" d="M27 25c2-2 7-2 7 1 4 1 4 7-1 7 0 4-6 4-7 0-3 0-4-5 1-8Z"/></g>
      </>}
      {value==='👏'&&<>
        <g className="emote-clap-left"><path d={hand} fill="#ffad79" transform="rotate(-25 18 24)"/></g>
        <g className="emote-clap-right"><path d={hand} fill="#ffd63d" transform="translate(41 2) scale(-1 1) rotate(-26 18 24)"/></g>
        <path className="emote-clap-marks" d="M16 6l-2-3m7 2V1m5 5 2-3" fill="none"/>
      </>}
    </svg>
  </span>;
}
