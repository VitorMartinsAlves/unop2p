import * as T from 'three';
import type {Color} from '../../game/types';
import {CARD_PALETTE} from './spatialTypes';

import {SPECIAL,type SpecialKind} from './specialEvents';

const colors=['#f27073','#f4cb53','#72eab5','#83acff'].map(c=>new T.Color(c));
export function createSpecialFx(parent:T.Object3D,reduced:boolean){
  const group=new T.Group();group.position.set(.42,1.67,.14);group.visible=false;parent.add(group);
  const count=144,geo=new T.BufferGeometry(),seed=new Float32Array(count*3),p=new Float32Array(count*3);
  for(let i=0;i<count;i++){seed[i*3]=(i*.61803398875)%1;seed[i*3+1]=(i*.38196601125+.13)%1;seed[i*3+2]=(i*.754877666+.3)%1;}
  geo.setAttribute('position',new T.BufferAttribute(p,3));geo.setAttribute('aSeed',new T.BufferAttribute(seed,3));
  const shader=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:{uTime:{value:0},uMode:{value:0},uHue:{value:new T.Color()},uDirection:{value:1},uCount:{value:1}},vertexShader:
    'attribute vec3 aSeed;uniform float uTime,uMode,uDirection,uCount;uniform vec3 uHue;varying vec3 vColor;varying float vAlpha;'+
    'void main(){float t=clamp(uTime,0.,1.);float a=aSeed.x*6.283185;float f=aSeed.y;float phase=clamp((t-f*.16)/.84,0.,1.);float r=(.14+1.3*phase)*(.35+f*.65);vec3 p=vec3(cos(a)*r,.05+sin(phase*3.14159)*(.25+aSeed.z*.52),sin(a)*r);vColor=uHue;'+
    'if(uMode<1.5){float rings= uMode<.5?2.:4.;float wave=floor(aSeed.z*rings);float q=clamp((t-wave*.11)*1.45,0.,1.);p=vec3(cos(a)*q*.54,.12+sin(q*3.14159)*.56,sin(a)*q*.48+uDirection*q*1.45);if(uMode>.5){vColor=mix(uHue,vec3(.97,.75,.22),f);p.y+=sin(q*3.14159)*.23;}}'+
    'else if(uMode<2.5){a+=phase*7.;r=.64*(1.-phase*.7);p=vec3(cos(a)*r,.08+sin(phase*3.14159)*.49,sin(a)*r);vColor=aSeed.x<.25?vec3(1.,.18,.25):aSeed.x<.5?vec3(1.,.73,.15):aSeed.x<.75?vec3(.1,.85,.4):vec3(.21,.46,1.);vColor=mix(vColor,uHue,smoothstep(.4,.85,t));}'+
    'else if(uMode<3.5){a+=(aSeed.z<.5?-1.:1.)*phase*8.;p=vec3(cos(a)*r,.12+sin(phase*3.14159)*.35,sin(a)*r);}else{p.y*=.35;p.x*=.78;p.z*=.78;}'+
    'vAlpha=sin(3.14159*clamp(t*1.25,0.,1.))*(1.-smoothstep(.7,1.,t));vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;gl_PointSize=clamp((5.+aSeed.z*7.)/max(1.,-mv.z*.38),2.,12.)*(.5+.5*vAlpha);}',
    fragmentShader:'varying vec3 vColor;varying float vAlpha;void main(){float d=length(gl_PointCoord-.5)*2.;float a=pow(max(0.,1.-d),1.6)*vAlpha;gl_FragColor=vec4(vColor,a);}'});
  const points=new T.Points(geo,shader);points.frustumCulled=false;group.add(points);
  const ringGeo=new T.TorusGeometry(1,.021,8,64);
  const rings=Array.from({length:4},()=>{const m=new T.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:0,depthWrite:false,blending:T.AdditiveBlending});const mesh=new T.Mesh(ringGeo,m);mesh.rotation.x=-Math.PI/2;group.add(mesh);return mesh;});
  const canvas=document.createElement('canvas');canvas.width=256;canvas.height=128;const ctx=canvas.getContext('2d')!;const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;
  const labelMat=new T.SpriteMaterial({map:texture,transparent:true,depthWrite:false});const label=new T.Sprite(labelMat);label.scale.set(.65,.325,1);group.add(label);
  let kind:SpecialKind|null=null,age=0;
  function clear(){kind=null;group.visible=false;}
  function trigger(next:SpecialKind,color:Color,fromLocal:boolean){
    kind=next;age=0;group.visible=true;points.visible=!reduced;shader.uniforms.uTime.value=0;shader.uniforms.uMode.value=SPECIAL[next].mode;shader.uniforms.uHue.value.set(CARD_PALETTE[color]);shader.uniforms.uDirection.value=fromLocal?-1:1;
    ctx.clearRect(0,0,256,128);ctx.font='900 88px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';ctx.lineJoin='round';ctx.lineWidth=10;ctx.strokeStyle='#242017';ctx.fillStyle='#fff6dd';const text={draw2:'+2',draw4:'+4',wild:'COR',reverse:'⇄',skip:'⊘'}[next];ctx.strokeText(text,128,66);ctx.fillText(text,128,66);texture.needsUpdate=true;
    rings.forEach((ring,i)=>{ring.visible=!reduced&&i<SPECIAL[next].rings;ring.material.color.copy(next==='draw4'?colors[i]:new T.Color(CARD_PALETTE[color]));ring.material.opacity=0;ring.scale.setScalar(.12);});
    label.position.set(0,.44,0);label.material.opacity=reduced?0:1;
    if(reduced)clear();
  }
  function tick(dt:number){
    if(!kind)return;
    age+=dt;const spec=SPECIAL[kind],t=age/spec.duration;if(t>=1){clear();return;}
    shader.uniforms.uTime.value=t;
    rings.forEach((ring,i)=>{const q=T.MathUtils.clamp((t-i*.10)*1.4,0,1);ring.scale.setScalar(.18+q*(kind==='draw4'?1.18:.86));ring.position.y=i*.025;ring.material.opacity=Math.sin(q*Math.PI)*.72;});
    label.position.y=.40+.35*t;label.material.opacity=(1-T.MathUtils.smoothstep(t,.58,1))*Math.min(1,t*13);
  }
  return {trigger,tick,clear,dispose(){group.removeFromParent();geo.dispose();shader.dispose();ringGeo.dispose();rings.forEach(r=>r.material.dispose());labelMat.dispose();texture.dispose();}};
}
