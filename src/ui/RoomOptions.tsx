import {Settings2} from 'lucide-react';
import {HOUSE_RULES,PRESETS,presetName,type SeriesLength} from '../game/roomOptions';
import type {Settings} from '../game/types';

export function RoomRulesSummary({settings,seriesLength}:{settings:Settings;seriesLength:SeriesLength}){
  const rules=HOUSE_RULES.filter(({key})=>settings[key]);
  return <section className="room-rules-summary" aria-label="Regras da sala">
    <strong>{presetName(settings)} · {seriesLength===1?'Rodadas livres':`Melhor de ${seriesLength}`}</strong>
    {rules.length===0?<p>Sem regras opcionais.</p>:<ul>{rules.map(rule=><li key={rule.key}>{rule.label}</li>)}</ul>}
  </section>;
}

export default function RoomOptions({settings,seriesLength,onSettings,onSeries}:{settings:Settings;seriesLength:SeriesLength;onSettings:(settings:Settings)=>void;onSeries:(length:SeriesLength)=>void}){
  const selected=presetName(settings);
  return <div className="rules-options">
    <h3><Settings2 size={17}/> Regras da casa</h3>
    <div className="mode-options rule-presets" role="group" aria-label="Presets de regras">
      {PRESETS.map(preset=><button key={preset.name} className={selected===preset.name?'selected-option':''} aria-pressed={selected===preset.name} onClick={()=>onSettings({...preset.settings})}>{preset.name}</button>)}
    </div>
    <label className="field-label series-field">Formato da partida<select value={seriesLength} onChange={e=>onSeries(Number(e.target.value) as SeriesLength)}>
      <option value={1}>Rodadas livres</option><option value={3}>Melhor de 3</option><option value={5}>Melhor de 5</option>
    </select></label>
    {seriesLength!==1&&<p className="fineprint">A série termina quando alguém vence {(seriesLength+1)/2} rodadas.</p>}
    {HOUSE_RULES.map(({key,label,description})=><label key={key}>
      <span>{label}<small>{description}</small></span>
      <input type="checkbox" checked={settings[key]} onChange={e=>onSettings({...settings,[key]:e.target.checked})}/>
    </label>)}
  </div>;
}
