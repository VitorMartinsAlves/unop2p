import Avatar,{avatarColors,avatarFaces} from './Avatar';

export default function AvatarPicker({id,fallback,label,onChange}:{id:number|undefined;fallback:number;label:string;onChange:(id:number|undefined)=>void}){
  const selected=id??fallback;
  const face=Math.floor(selected/avatarColors.length);
  const color=selected%avatarColors.length;

  return <details className="avatar-picker">
    <summary><Avatar id={selected}/><span><strong>{label}</strong><small>{id===undefined?'Sorteado na sala':`${avatarFaces[face]} · ${avatarColors[color]}`}</small></span></summary>
    <label className="field-label">Personagem<select value={face} onChange={e=>onChange(Number(e.target.value)*avatarColors.length+color)}>
      {avatarFaces.map((name,index)=><option key={name} value={index}>{name}</option>)}
    </select></label>
    <label className="field-label">Cor do avatar<select value={color} onChange={e=>onChange(face*avatarColors.length+Number(e.target.value))}>
      {avatarColors.map((name,index)=><option key={name} value={index}>{name}</option>)}
    </select></label>
    <button className="text-link" disabled={id===undefined} onClick={()=>onChange(undefined)}>Usar avatar aleatório</button>
  </details>;
}
