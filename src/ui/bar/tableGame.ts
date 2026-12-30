import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import type {Card} from '../../game/types';
import {createSpecialFx} from './specialFx';
import {newSpecial,specialKind,SPECIAL} from './specialEvents';
import {CARD_PALETTE,type SpatialActions,type SpatialState} from './spatialTypes';

const W=.34,H=.50,THICK=.013;
const TABLE_Y=1.58,SEAT_Z=2.17;
const mark={red:'◆',yellow:'●',green:'▲',blue:'■'};
const symbols:Record<string,string>={skip:'⊘',reverse:'⇄',draw2:'+2',wild:'✦',draw4:'+4'};
const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const clamp=(x:number,a:number,b:number)=>Math.max(a,Math.min(b,x));
function shape(w:number,h:number,r:number){
  const s=new T.Shape(),x=-w/2,y=-h/2;
  s.moveTo(x+r,y);s.lineTo(x+w-r,y);s.quadraticCurveTo(x+w,y,x+w,y+r);
  s.lineTo(x+w,y+h-r);s.quadraticCurveTo(x+w,y+h,x+w-r,y+h);
  s.lineTo(x+r,y+h);s.quadraticCurveTo(x,y+h,x,y+h-r);s.lineTo(x,y+r);s.quadraticCurveTo(x,y,x+r,y);
  return s;
}
function texture(card?:Card){
  const canvas=document.createElement('canvas');canvas.width=384;canvas.height=576;
  const c=canvas.getContext('2d')!;const bg=card?.color?CARD_PALETTE[card.color]:'#182b32';
  c.fillStyle='#f5ebd5';c.fillRect(0,0,384,576);
  c.beginPath();c.roundRect(15,15,354,546,31);c.fillStyle=bg;c.fill();
  c.save();c.translate(192,288);c.rotate(-.43);c.beginPath();c.ellipse(0,0,120,196,0,0,Math.PI*2);
  c.fillStyle=card?'#f6edda':'#314a4d';c.fill();c.lineWidth=5;c.strokeStyle='#ffffff43';c.stroke();
  if(card?.color===null){const cs=Object.values(CARD_PALETTE);for(let i=0;i<4;i++){c.beginPath();c.moveTo(0,0);c.ellipse(0,0,111,181,0,i*Math.PI/2,(i+1)*Math.PI/2);c.closePath();c.fillStyle=cs[i];c.fill();}}
  c.restore();c.textAlign='center';c.textBaseline='middle';const sym=card?symbols[String(card.value)]??String(card.value):'✦';
  c.font='900 '+(sym.length>1?'134':'178')+'px system-ui,sans-serif';
  c.fillStyle=card?.color?'#142c31':'#fff2d7';c.strokeStyle='#132323';c.lineWidth=card?.color?1:8;if(!card?.color)c.strokeText(sym,192,290);c.fillText(sym,192,290);
  if(card){for(const rev of [false,true]){c.save();c.translate(rev?336:48,rev?523:53);if(rev)c.rotate(Math.PI);c.font='900 63px system-ui,sans-serif';c.fillStyle='#fff9e7';c.strokeStyle='#142c31';c.lineWidth=5;c.strokeText(sym,0,0);c.fillText(sym,0,0);c.font='900 27px system-ui';c.fillText(card.color?mark[card.color]:'✦',0,42);c.restore();}}
  else{c.font='800 32px system-ui';c.fillStyle='#c3f0bb';c.fillText('UNOP2P',192,440);}
  const t=new T.CanvasTexture(canvas);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t;
}
type Rig={root:T.Group;model:T.Group;bone:(s:string)=>T.Bone|undefined;mixer:T.AnimationMixer;headMesh:T.Mesh[];localHide:T.Mesh[];fingerBase:Map<T.Bone,T.Quaternion>;local:boolean;side:number;reaction:number;idle:T.AnimationAction|null;gesture:T.AnimationAction|null};
type Pose={p:T.Vector3;q:T.Quaternion;s:number};
type Flight={mesh:T.Group;from:Pose;to:Pose;age:number;duration:number;arc:number;spin:number;landing:T.Group|null};
function disposeModel(root:T.Object3D){
  const materials=new Set<T.Material>(),geometries=new Set<T.BufferGeometry>(),textures=new Set<T.Texture>();
  root.traverse(o=>{if(o instanceof T.Mesh){geometries.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:[o.material]){materials.add(m);for(const value of Object.values(m))if(value instanceof T.Texture)textures.add(value);}}});
  textures.forEach(t=>t.dispose());geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());
}
function aim(bone:T.Bone|undefined,target:T.Vector3){
  if(!bone||!bone.parent)return;
  bone.updateWorldMatrix(true,false);
  const origin=bone.getWorldPosition(v()),dir=target.clone().sub(origin).normalize();
  if(dir.lengthSq()<.001)return;
  const world=bone.getWorldQuaternion(new T.Quaternion()),axis=v(0,1,0).applyQuaternion(world);
  const q=new T.Quaternion().setFromUnitVectors(axis,dir).multiply(world);
  bone.quaternion.copy(bone.parent.getWorldQuaternion(new T.Quaternion()).invert().multiply(q));
  bone.updateWorldMatrix(false,true);
}
function setWorldPosition(bone:T.Bone|undefined,p:T.Vector3){if(!bone?.parent)return;bone.position.copy(bone.parent.worldToLocal(p.clone()));bone.updateWorldMatrix(false,true);}
function solveArm(rig:Rig,side:'L'|'R',target:T.Vector3){
  const upper=rig.bone('UpperArm'+side),lower=rig.bone('LowerArm'+side),wrist=rig.bone('Wrist'+side);
  if(!upper||!lower||!wrist)return;
  const start=upper.getWorldPosition(v()),elbow=lower.getWorldPosition(v()),end=wrist.getWorldPosition(v());
  const a=start.distanceTo(elbow),b=elbow.distanceTo(end);
  const diff=target.clone().sub(start),d=clamp(diff.length(),.035,Math.max(.04,a+b-.006)),dir=diff.normalize();
  const pole=v((side==='L'?1:-1)*rig.side,-.8,0);pole.addScaledVector(dir,-pole.dot(dir)).normalize();
  const along=(a*a-b*b+d*d)/(2*d),height=Math.sqrt(Math.max(0,a*a-along*along));
  const bend=start.clone().addScaledVector(dir,along).addScaledVector(pole,height);
  aim(upper,bend);aim(lower,start.clone().addScaledVector(dir,d));
  // Fingers face toward the held cards. The supplied GLB has individual finger joints.
  const here=wrist.getWorldPosition(v());aim(wrist,here.clone().add(rig.local?v(0,.44,.86*rig.side):v(side==='L'?-.14:.14,.96,-.13)));
  for(const finger of ['Index','Middle','Ring','Pinky','Thumb'])for(const i of [2,3,4]){const joint=rig.bone(finger+i+side),rest=joint&&rig.fingerBase.get(joint);if(joint&&rest)joint.quaternion.copy(rest).multiply(new T.Quaternion().setFromAxisAngle(v(1),rig.local?(finger==='Thumb'?-.22:-.38):(finger==='Thumb'?-.36:-.58)));}
}
function poseRig(rig:Rig,local:boolean){
  rig.local=local;rig.side=local?-1:1;rig.root.position.set(0,-.48,local?SEAT_Z:-SEAT_Z);rig.root.rotation.y=local?Math.PI:0;
  rig.headMesh.forEach(m=>m.visible=!local);rig.localHide.forEach(m=>m.visible=!local);
  const body=rig.bone('Body');if(body)body.quaternion.identity();
  rig.root.updateMatrixWorld(true);
  for(const side of ['L','R'] as const){
    const upper=rig.bone('UpperLeg'+side),lower=rig.bone('LowerLeg'+side),foot=rig.bone('Foot'+side);
    if(upper&&lower){
      const start=upper.getWorldPosition(v()),x=(side==='L'?1:-1)*rig.side;
      aim(upper,start.clone().add(v(x*.12,-.08,rig.side*.65)));
      const knee=lower.getWorldPosition(v());aim(lower,knee.clone().add(v(0,-1,rig.side*.08)));
      const toe=lower.children[0];
      if(toe)setWorldPosition(foot,toe.getWorldPosition(v()));
    }
  }
}
async function loadRig(url:string){
  const gltf=await new GLTFLoader().loadAsync(url),model=gltf.scene,root=new T.Group();
  root.add(model);root.scale.setScalar(1.74);
  const bones=new Map<string,T.Bone>(),headMesh:T.Mesh[]=[],localHide:T.Mesh[]=[];
  const normalized=(name:string)=>name.replace(/[^a-z0-9]/gi,'').toLowerCase();
  model.traverse(o=>{
    if(o instanceof T.Bone)bones.set(normalized(o.name),o);
    if(o instanceof T.Mesh){o.castShadow=true;o.receiveShadow=true;o.frustumCulled=false;
      const part=o.name+' '+(o.parent?.name||'');if(/head/i.test(part))headMesh.push(o);const mats=Array.isArray(o.material)?o.material:[o.material];if(!/body/i.test(part)||!mats.some(m=>/^skin$/i.test(m.name)))localHide.push(o);
      for(const m of Array.isArray(o.material)?o.material:[o.material]){
        if(m instanceof T.MeshStandardMaterial){m.roughness=.8;m.metalness=0;}
      }
    }
  });
  const bone=(name:string)=>bones.get(normalized(name)),head=bone('Head'),torso=bone('Chest');const fingerBase=new Map<T.Bone,T.Quaternion>();for(const [name,b] of bones)if(/^(index|middle|ring|pinky|thumb)[234][lr]$/.test(name))fingerBase.set(b,b.quaternion.clone());
  // Seated animation is authored for this rig, rather than playing the standing walk/idle clips.
  const tracks:T.KeyframeTrack[]=[];
  for(const [joint,amount] of [[head,.045],[torso,.028]] as const){
    if(!joint)continue;const base=joint.quaternion.clone(),values:number[]=[];
    for(const angle of [0,amount,0,-amount,0])values.push(...base.clone().multiply(new T.Quaternion().setFromAxisAngle(v(1,0,0),angle)).toArray());
    tracks.push(new T.QuaternionKeyframeTrack(joint.name+'.quaternion',[0,1,2,3,4],values));
  }
  const mixer=new T.AnimationMixer(model);
  const idle=tracks.length?mixer.clipAction(new T.AnimationClip('Seated breathing',4,tracks)).play():null;
  const gestureTracks:T.KeyframeTrack[]=[];
  for(const [joint,axis,amount] of [[head,v(0,1,0),.25],[torso,v(1,0,0),-.12]] as const){
    if(!joint)continue;const q=joint.quaternion.clone(),tilt=q.clone().multiply(new T.Quaternion().setFromAxisAngle(axis,amount));
    gestureTracks.push(new T.QuaternionKeyframeTrack(joint.name+'.quaternion',[0,.28,.7],q.toArray().concat(tilt.toArray(),q.toArray())));
  }
  const gesture=gestureTracks.length?mixer.clipAction(new T.AnimationClip('Seated reaction',.7,gestureTracks)).play().setEffectiveWeight(0):null;
  const rig:Rig={root,model,bone,mixer,headMesh,localHide,fingerBase,local:false,side:1,reaction:0,idle,gesture};
  poseRig(rig,false);return rig;
}
export function createSpatialTable(scene:T.Scene,camera:T.PerspectiveCamera,canvas:HTMLCanvasElement,opts:{reduced:boolean;onModels:()=>void;onFailure:()=>void;onInvalidate:()=>void;actions:()=>SpatialActions}){
  const group=new T.Group();group.name='Playable table';group.visible=false;scene.add(group);
  const shape2=shape(W,H,.035),face=new T.ShapeGeometry(shape2,12),uv=face.attributes.uv;
  for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)/W+.5,uv.getY(i)/H+.5);
  const edges=new T.ExtrudeGeometry(shape2,{depth:THICK,bevelEnabled:false,curveSegments:8});edges.translate(0,0,-THICK/2);
  const edgeMat=new T.MeshStandardMaterial({color:'#dcd2bf',roughness:.77});
  const rimGeo=new T.BufferGeometry().setFromPoints(shape(W+.012,H+.012,.037).getPoints(12).map(p=>v(p.x,p.y,THICK/2+.004)));
  const rimMat=new T.LineBasicMaterial({color:'#c8ffb7',transparent:true,opacity:.92});
  const shadowCanvas=document.createElement('canvas');shadowCanvas.width=shadowCanvas.height=64;const ctx=shadowCanvas.getContext('2d')!;const grd=ctx.createRadialGradient(32,32,3,32,32,31);grd.addColorStop(0,'rgba(43,23,11,.55)');grd.addColorStop(.65,'rgba(43,23,11,.24)');grd.addColorStop(1,'rgba(43,23,11,0)');ctx.fillStyle=grd;ctx.fillRect(0,0,64,64);
  const shadowTex=new T.CanvasTexture(shadowCanvas),shadowMat=new T.MeshBasicMaterial({map:shadowTex,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2});const shadowGeo=new T.PlaneGeometry(.66,.75);
  for(const x of [-.48,.42]){const blob=new T.Mesh(shadowGeo,shadowMat);blob.position.set(x,1.574,.15);blob.rotation.x=-Math.PI/2;group.add(blob);}
  const texCache=new Map<string,T.CanvasTexture>(),matCache=new Map<string,T.MeshStandardMaterial>();
  function material(card?:Card){const key=card?String(card.color)+':'+card.value:'back';let m=matCache.get(key);if(!m){const tex=texture(card);texCache.set(key,tex);m=new T.MeshStandardMaterial({map:tex,roughness:.75,metalness:0,emissiveMap:tex,emissive:0xffffff,emissiveIntensity:.16});matCache.set(key,m);}return m;}
  const backMat=material();
  function createCard(card?:Card){const g=new T.Group(),edge=new T.Mesh(edges,edgeMat),front=new T.Mesh(face,material(card)),back=new T.Mesh(face,backMat);front.position.z=THICK/2+.001;back.position.z=-THICK/2-.001;back.rotation.y=Math.PI;edge.castShadow=true;edge.receiveShadow=true;const rim=new T.LineLoop(rimGeo,rimMat);rim.visible=false;g.add(edge,front,back,rim);return g;}
  const deck=new T.Group(),discard=new T.Group(),hand=new T.Group(),opponentHand=new T.Group(),air=new T.Group();
  group.add(deck,discard,hand,opponentHand,air);
  const specialFx=createSpecialFx(group,opts.reduced);
  const deckCards:T.Group[]=[];for(let i=0;i<9;i++){const c=createCard();c.position.set(-.48,TABLE_Y+.008+i*.014,.16);c.rotation.x=-Math.PI/2;c.rotation.z=.025;deck.add(c);deckCards.push(c);}
  deck.userData.action='draw';
  const stackBase=new T.Group();group.add(stackBase);
  for(let i=0;i<4;i++){const c=createCard();c.position.set(.42,TABLE_Y+.008+i*.014,.14);c.rotation.x=-Math.PI/2;c.rotation.z=(i-1.5)*.04;stackBase.add(c);}
  const discardCard=createCard();discardCard.position.set(.42,TABLE_Y+.075,.14);discardCard.rotation.x=-Math.PI/2;discardCard.rotation.z=-.07;discard.add(discardCard);
  const handCards=new Map<string,T.Group>(),opponentCards:T.Group[]=[];
  for(let i=0;i<8;i++){const c=createCard();opponentHand.add(c);opponentCards.push(c);}
  const ray=new T.Raycaster();ray.params.Line={threshold:.004};let hovered:string|null=null,down:{x:number;y:number}|null=null,snapshot:SpatialState|null=null,last:SpatialState|null=null;
  let dead=false,loading=false,loaded=false,rigs:Rig[]=[],flights:Flight[]=[];
  const pose=(object:T.Object3D):Pose=>({p:object.position.clone(),q:object.quaternion.clone(),s:object.scale.x});
  function apply(object:T.Object3D,p:Pose){object.position.copy(p.p);object.quaternion.copy(p.q);object.scale.setScalar(p.s);}
  const tablePose=(x:number,z:number,y=TABLE_Y+.09):Pose=>({p:v(x,y,z),q:new T.Quaternion().setFromAxisAngle(v(1),-Math.PI/2),s:1});
  function flight(card:Card|undefined,from:Pose,to:Pose,landing:T.Group|null){
    if(opts.reduced)return;
    const mesh=createCard(card);air.add(mesh);apply(mesh,from);if(landing)landing.visible=false;const kind=card?specialKind(card.value):null,spec=kind&&landing===discardCard?SPECIAL[kind]:null;flights.push({mesh,from,to,age:0,duration:spec?.flight??.46,arc:spec?.arc??.40,spin:spec&&(kind==='wild'||kind==='reverse'||kind==='draw4')?Math.PI*2:0,landing});
  }
  function clearFlights(){for(const f of flights){air.remove(f.mesh);if(f.landing)f.landing.visible=true;}flights=[];}
  function loadModels(){
    if(loading||loaded||dead)return;loading=true;
    const base=import.meta.env.BASE_URL+'assets/models/characters/';
    Promise.allSettled([loadRig(base+'casual-man.glb'),loadRig(base+'casual-woman.glb')]).then(results=>{
      const good=results.flatMap(r=>r.status==='fulfilled'?[r.value]:[]);
      if(dead||good.length!==2){good.forEach(r=>disposeModel(r.model));if(!dead)opts.onFailure();return;}
      rigs=good;loaded=true;for(const r of rigs)group.add(r.root);
      if(snapshot)assignSeats(snapshot);opts.onModels();opts.onInvalidate();
    });
  }
  function assignSeats(s:SpatialState){
    if(!loaded)return;
    const local=s.viewer==='p1'?1:0;
    rigs.forEach((r,i)=>poseRig(r,i===local));
    // Opponents have different original silhouettes, hair, and clothing.
  }
  function visibleCards(s:SpatialState){return s.blocked?[]:s.hand.slice(s.page*s.pageSize,(s.page+1)*s.pageSize);}
  function fanPose(index:number,total:number,highlight=false):Pose{
    const t=total<=1?0:(index/(total-1)-.5)*2;
    const scale=clamp(camera.aspect*.76,.52,.70),span=Math.min(.91,camera.aspect*.69);
    const p=v(t*span/2,1.77+.07*(1-t*t)+(highlight?.07:0),1.64+index*.006+(highlight?.025:0));
    return {p,q:new T.Quaternion().setFromEuler(new T.Euler(-.46,0,-t*.28)),s:scale};
  }
  function sync(s:SpatialState|null){
    snapshot=s;group.visible=!!s;
    if(!s){last=null;clearFlights();specialFx.clear();delete canvas.dataset.specialEffect;return;}
    loadModels();
    const switched=!last||last.viewer!==s.viewer||last.round!==s.round;
    if(switched){clearFlights();specialFx.clear();delete canvas.dataset.specialEffect;assignSeats(s);}
    if(s.blocked)clearFlights();
    const previous=last;
    const wanted=visibleCards(s),ids=new Set(wanted.map(x=>x.card.id));
    for(const [id,mesh] of handCards)if(!ids.has(id)){hand.remove(mesh);handCards.delete(id);}
    const discarded=previous&&!switched&&previous.discard.id!==s.discard.id;
    const prevHand=previous?.hand||[];
    const fromLocal=discarded&&prevHand.some(x=>x.card.id===s.discard.id);
    const destination=pose(discardCard);
    (discardCard.children[1] as T.Mesh).material=material(s.discard);discardCard.visible=!flights.some(f=>f.landing===discardCard);
    const effect=switched?null:newSpecial(previous?.discard??null,s.discard);
    if(effect){specialFx.trigger(effect,s.activeColor,!!fromLocal);canvas.dataset.specialEffect=effect;}
    if(discarded&&!s.blocked){
      for(let i=flights.length-1;i>=0;i--)if(flights[i].landing===discardCard){air.remove(flights[i].mesh);flights.splice(i,1);}
      const oldVisible=previous?visibleCards(previous):[];
      const oldIndex=oldVisible.findIndex(x=>x.card.id===s.discard.id);
      const origin=fromLocal?fanPose(Math.max(0,oldIndex),Math.max(1,oldVisible.length)):({p:v(.04,1.74,-1.59),q:new T.Quaternion().setFromEuler(new T.Euler(.18,Math.PI,0)),s:.88});
      flight(s.discard,origin,destination,discardCard);
      if(!fromLocal){const opponent=rigs.find(r=>!r.local);if(opponent)opponent.reaction=1;}
    }
    for(let i=0;i<wanted.length;i++){
      const {card,legal}=wanted[i];let mesh=handCards.get(card.id);
      if(!mesh){mesh=createCard(card);mesh.userData.action='card';mesh.userData.id=card.id;handCards.set(card.id,mesh);hand.add(mesh);apply(mesh,fanPose(i,wanted.length));
        if(!switched&&previous&&!previous.blocked&&!prevHand.some(x=>x.card.id===card.id)&&!s.blocked)flight(card,tablePose(-.48,.16),fanPose(i,wanted.length),mesh);
      }
      mesh.userData.legal=legal;mesh.children[3].visible=legal;mesh.visible=!flights.some(f=>f.landing===mesh);apply(mesh,fanPose(i,wanted.length,card.id===s.selected));
    }
    if(!switched&&previous&&s.opponent&&previous.opponent&&s.opponent.count>previous.opponent.count&&!s.blocked){
      const to={p:v(0,1.74,-1.59),q:new T.Quaternion().setFromEuler(new T.Euler(.15,0,0)),s:.84};flight(undefined,tablePose(-.48,.16),to,null);const other=rigs.find(r=>!r.local);if(other)other.reaction=.85;
    }
    if(!switched&&previous?.lastAction!==s.lastAction&&/UNO|venceu|\+4|\+2/.test(s.lastAction)){const other=rigs.find(r=>!r.local);if(other)other.reaction=1;}
    const deckN=Math.min(9,Math.max(1,Math.ceil(s.deckCount/12)));deckCards.forEach((m,i)=>m.visible=i<deckN);
    const opponentCount=Math.min(8,s.opponent?.count||0);
    opponentCards.forEach((m,i)=>{m.visible=i<opponentCount;const t=opponentCount<=1?0:(i/(opponentCount-1)-.5)*2;m.position.set(t*.29,1.76+.045*(1-t*t),-1.60+i*.006);m.scale.setScalar(.57);m.rotation.set(.06,0,-t*.38);});
    last=s;
    opts.onInvalidate();
  }
  const findAction=(event:PointerEvent)=>{
    if(!snapshot||snapshot.blocked)return null;
    const rect=canvas.getBoundingClientRect();ray.setFromCamera(new T.Vector2((event.clientX-rect.left)/rect.width*2-1,-(event.clientY-rect.top)/rect.height*2+1),camera);
    const hits=ray.intersectObjects([...handCards.values()].filter(g=>g.visible).concat(snapshot.canDraw?[deck]:[]),true);
    for(const hit of hits){let obj:T.Object3D|null=hit.object;let action:T.Object3D|null=null,visible=true;while(obj&&obj!==group){if(!obj.visible){visible=false;break;}if(obj.userData.action)action=obj;obj=obj.parent;}if(visible&&action)return action;}
    return null;
  };
  function pointerMove(e:PointerEvent){const hit=findAction(e);const next=hit?.userData.action==='card'&&hit.userData.legal?String(hit.userData.id):null;if(next!==hovered){hovered=next;opts.onInvalidate();}canvas.style.cursor=hit&&(hit.userData.action==='draw'||hit.userData.legal)?'pointer':'default';}
  const pointerDown=(e:PointerEvent)=>{down={x:e.clientX,y:e.clientY};};
  const pointerUp=(e:PointerEvent)=>{if(!down||Math.hypot(e.clientX-down.x,e.clientY-down.y)>12){down=null;return;}down=null;const hit=findAction(e);if(hit?.userData.action==='draw'&&snapshot?.canDraw)opts.actions().onDraw();else if(hit?.userData.action==='card'&&hit.userData.legal)opts.actions().onCard(String(hit.userData.id));};
  const pointerLeave=()=>{hovered=null;down=null;canvas.style.cursor='default';opts.onInvalidate();};
  canvas.addEventListener('pointermove',pointerMove);canvas.addEventListener('pointerdown',pointerDown);canvas.addEventListener('pointerup',pointerUp);canvas.addEventListener('pointerleave',pointerLeave);
  function project(point:T.Vector3){const p=point.clone().project(camera);return {x:(p.x*.5+.5)*100,y:(-p.y*.5+.5)*100};}
  function tick(dt:number,time:number){
    if(!snapshot||!group.visible)return;
    const s=snapshot;const visible=visibleCards(s);specialFx.tick(dt);
    for(let i=0;i<visible.length;i++){const id=visible[i].card.id,m=handCards.get(id);if(!m)continue;const dest=fanPose(i,visible.length,id===hovered||id===s.selected);m.position.lerp(dest.p,opts.reduced?1:Math.min(1,dt*15));m.quaternion.slerp(dest.q,opts.reduced?1:Math.min(1,dt*15));m.scale.setScalar(dest.s);}
    for(let i=flights.length-1;i>=0;i--){const f=flights[i];f.age+=dt;const a=clamp(f.age/f.duration,0,1),e=a*a*(3-2*a);f.mesh.position.copy(f.from.p).lerp(f.to.p,e);f.mesh.position.y+=Math.sin(a*Math.PI)*f.arc;f.mesh.quaternion.copy(f.from.q).slerp(f.to.q,e);if(f.spin)f.mesh.rotateY(f.spin*e);f.mesh.scale.setScalar(T.MathUtils.lerp(f.from.s,f.to.s,e));
      if(a>=1){air.remove(f.mesh);if(f.landing)f.landing.visible=true;flights.splice(i,1);}}
    for(const rig of rigs){
      if(!opts.reduced){rig.idle?.setEffectiveWeight(1-rig.reaction*.65);rig.gesture?.setEffectiveWeight(rig.reaction*.65);rig.mixer.update(dt);}
      rig.reaction=Math.max(0,rig.reaction-dt*1.7);
      const n=opts.reduced?0:Math.sin(time*2.1)*.012;
      const left=rig.local?v(-.30,1.60+n,1.72):v(.285,1.48+n,-1.87);
      const right=rig.local?v(.30,1.60+n,1.72):v(-.285,1.48+rig.reaction*.06,-1.87+rig.reaction*.045);
      rig.root.updateMatrixWorld(true);solveArm(rig,'L',left);solveArm(rig,'R',right);
    }
    const app=canvas.closest<HTMLElement>('.app');if(app){
      const head=rigs.find(r=>!r.local)?.bone('Head')?.getWorldPosition(v())??v(0,2.42,-SEAT_Z);head.y+=.76;
      const p=project(head),d=project(v(-.48,TABLE_Y+.12,.16));app.style.setProperty('--opponent-x',clamp(p.x,12,88)+'%');app.style.setProperty('--opponent-y',clamp(p.y,10,26)+'%');canvas.dataset.deckX=String(d.x);canvas.dataset.deckY=String(d.y);
      let playable=-1;for(let i=visible.length-1;i>=0;i--)if(visible[i].legal){playable=i;break;}if(playable>=0){const mesh=handCards.get(visible[playable].card.id);if(mesh){const p=project(mesh.localToWorld(v(-W/2+.045,H/2-.055,THICK/2+.006)));canvas.dataset.cardX=String(p.x);canvas.dataset.cardY=String(p.y);canvas.dataset.cardId=visible[playable].card.id;}}else{delete canvas.dataset.cardId;}
    }
  }
  return {sync,tick,dispose(){dead=true;clearFlights();specialFx.dispose();canvas.removeEventListener('pointermove',pointerMove);canvas.removeEventListener('pointerdown',pointerDown);canvas.removeEventListener('pointerup',pointerUp);canvas.removeEventListener('pointerleave',pointerLeave);for(const r of rigs){r.mixer.stopAllAction();disposeModel(r.model);}group.removeFromParent();edgeMat.dispose();edges.dispose();face.dispose();rimGeo.dispose();rimMat.dispose();shadowGeo.dispose();shadowTex.dispose();shadowMat.dispose();texCache.forEach(t=>t.dispose());matCache.forEach(m=>m.dispose());}};
}
