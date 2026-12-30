import type {CSSProperties} from 'react';
import type {GameView} from '../game/types';
import Avatar from './Avatar';
import type {AvatarReaction} from './Avatar';
import type {Emotes} from './useEmotes';
import Card from './Card';

const positions = [
  [],
  ['north'],
  ['west', 'east'],
  ['west', 'north', 'east'],
  ['west', 'north', 'east', 'south'],
];

export default function TableSeats({players, turn, viewer, reactions, emotes}: {players: GameView['players']; turn: string; viewer: string; reactions:Partial<Record<string,AvatarReaction>>;emotes:Emotes}) {
  const ownSeat = players.findIndex(player => player.id === viewer);
  const opponents = ownSeat < 0 ? players : [...players.slice(ownSeat + 1), ...players.slice(0, ownSeat)];

  return opponents.map((player, seat) => {
    const visibleCards = Math.min(player.count, 7);

    return (
      <div key={player.id} className={`opponent ${turn === player.id ? 'active-turn' : ''}`} data-opponent={player.id} data-seat={positions[opponents.length][seat]}>
        <div className="seat-label">
          <Avatar id={player.avatar} fallback={players.indexOf(player)} reaction={reactions[player.id]} emoji={emotes[player.id]} />
          <div className="seat-name">
            <strong title={player.name}>{player.name}</strong>
            <span>{player.count} {player.count === 1 ? 'carta' : 'cartas'}</span>
          </div>
        </div>
        <div className="opponent-cards" aria-hidden="true">
          {Array.from({length: visibleCards}, (_, index) => {
            const offset = index - (visibleCards - 1) / 2;
            return (
              <div key={index} className="opponent-card" style={{'--fan': `${offset * 9}deg`, '--arc': `${offset ** 2 * .5}px`} as CSSProperties}>
                <Card back />
              </div>
            );
          })}
        </div>
      </div>
    );
  });
}
