const handles=[
  'Rafinhah Do Capah','Larssia Nobre','VihhRoseta','CaduMadruga','Mavi Moon','Nandox','Biazinha da Lapa','Duduzin 019',
  'Lipeh na Mira','Mih Pixel','JuhPimenta','Nickzin','Betoca','Camilah Solar','Leozin do Vale','YasNeon',
  'Mari de Boa','Guizin sem Freio','TataKoi','Rique Vento','Nay Farofa','Tonhão 27','LunnaCafé','LuccasWave',
  'Iza Sampa','BrenoK','Thay Murcha','Nina Rabisca','DaniVortex','Kaka do Sótão','Teozera','Gabi Lótus',
  'JotaBrasa','Rayssa Violeta','Zé do Radar','Fê Granito','MikaNuvem','Otavim','Tico 71','NikoPipa',
  'Guh da Serra','Pietra Órbita','Joaco','LolaMansa','Sasa Goiaba','Caíque Ruído','Belzim','Manux',
  'Dodô Raio','Suh Tangerina','Murilov','Lua Trovão','Kiko Broto','Zazah','Dê Rabisco','Helô Canela',
  'Jéss Alecrim','Xandeco','Lari Faísca','Gui do Pátio','IsaMenta','Pati Lince','Renanz','CrisTrilha',
];
const aliases=['GG','FPS','V2','PVP','77','XP','22','Solo','BR','Main','404','Noob','Rank','Zero','VIP','Pro','88'];
const titles=[
  'Só mais uma','Última carta','Depois do café','Virada de mesa','Baralho aberto','Carta na manga','Mesa do recreio','Sem pressa',
  'Quase UNO','Plantão do baralho','Pausa pro jogo','Quatro cantos','Vale a revanche','Jogada de sorte','Fim de expediente','Rodada no sofá',
];
const profiles=['rápido','cuidadoso','ousado'] as const;
export type BotStyle=typeof profiles[number];
export type PracticeRoom={id:string;name:string;capacity:number;bots:{name:string;style:BotStyle}[]};

export function nicknameAt(serial:bigint,salt=34n){
  // 37 and 64 are coprime: every consecutive group of up to 64 slots has unique base handles.
  const slot=Number((serial*37n+salt)%BigInt(handles.length));
  const pass=serial/BigInt(handles.length);
  if(pass===0n)return handles[slot];
  // 17 aliases rotate independently, so each handle sees all aliases before needing a serial tag.
  return pass<=BigInt(aliases.length)
    ?`${handles[slot]} ${aliases[Number(serial%BigInt(aliases.length))]}`
    :`${handles[slot]} #${serial.toString(36).toUpperCase()}`;
}

let lobby:{rooms:PracticeRoom[];online:number}|undefined;

export function getPracticeLobby(){
  if(lobby)return lobby;
  let cursor=0n;
  const key='unop2p_nickname_cursor_v2';
  const saltKey='unop2p_nickname_salt_v2';
  let salt=BigInt(Math.floor(Math.random()*handles.length));
  try{
    const stored=localStorage.getItem(key);
    if(stored&&/^\d+$/.test(stored))cursor=BigInt(stored);
    const storedSalt=localStorage.getItem(saltKey);
    if(storedSalt&&/^\d+$/.test(storedSalt))salt=BigInt(storedSalt);
    localStorage.setItem(saltKey,salt.toString());
  }catch{/* The catalog stays available without storage. */}
  const capacities=[2,3,4,4];
  for(let index=capacities.length-1;index>0;index--){
    const other=Math.floor(Math.random()*(index+1));
    [capacities[index],capacities[other]]=[capacities[other],capacities[index]];
  }
  const batch=cursor/BigInt(capacities.reduce((sum,capacity)=>sum+capacity-1,0));
  const rooms=capacities.map((capacity,index)=>{
    const id=`mesa-local-${cursor}`;
    const title=Number((batch*4n+salt+BigInt(index))%BigInt(titles.length));
    const bots=Array.from({length:capacity-1},(_,seat)=>({name:nicknameAt(cursor++,salt),style:profiles[(index+seat)%profiles.length]}));
    return {id,name:titles[title],capacity,bots};
  });
  try{localStorage.setItem(key,cursor.toString());}catch{/* Use the in-memory catalog. */}
  lobby={rooms,online:rooms.reduce((total,room)=>total+room.bots.length,0)+12+Math.floor(Math.random()*24)};
  return lobby;
}
