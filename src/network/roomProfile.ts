const resumeKey=(room:string)=>`unop2p_seat_${room}`;

export function isResumeToken(token:unknown):token is string{
  return typeof token==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(token);
}

export function readResumeToken(room:string){
  const token=sessionStorage.getItem(resumeKey(room));
  return isResumeToken(token)?token:undefined;
}

export function ensureResumeToken(room:string){
  const token=readResumeToken(room)??crypto.randomUUID();
  sessionStorage.setItem(resumeKey(room),token);
  return token;
}

export function forgetSeat(room:string){
  if(room)sessionStorage.removeItem(resumeKey(room));
}
