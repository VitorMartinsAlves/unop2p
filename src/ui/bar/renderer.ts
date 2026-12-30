import * as T from 'three';
import {Reflector} from 'three/addons/objects/Reflector.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {Sky} from 'three/addons/objects/Sky.js';
import {createSpatialTable} from './tableGame';
import type {SpatialActions,SpatialState} from './spatialTypes';

export type SceneQuality='low'|'medium'|'high'|'ultra';
export type BarSceneHandle={dispose:()=>void;update:(playing:boolean,hue:string,eventKey:string,spatial:SpatialState|null)=>void};
type Options={quality:SceneQuality;reduced:boolean;playing:boolean;hue:string;eventKey:string;onFailure:()=>void;onReady:()=>void;onModels:()=>void;spatial:SpatialState|null;actions:()=>SpatialActions;adaptive?:boolean};
const clamp=(v:number,min:number,max:number)=>Math.max(min,Math.min(max,v));
function seeded(seed:number){return ()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};}

function woodTexture(){
  const c=document.createElement('canvas');c.width=512;c.height=256;
  const ctx=c.getContext('2d');if(!ctx)return null;
  const rng=seeded(120);
  ctx.fillStyle='#9b653d';ctx.fillRect(0,0,c.width,c.height);
  for(let i=0;i<230;i++){
    const y=rng()*256;ctx.strokeStyle=i%3===0?'rgba(29,14,8,.24)':'rgba(244,183,109,.13)';ctx.lineWidth=.3+rng()*2;
    ctx.beginPath();ctx.moveTo(-12,y);for(let x=0;x<540;x+=12)ctx.lineTo(x,y+Math.sin(x*.019+i)*2.2+Math.sin(x*.042+i)*.8);ctx.stroke();
  }
  const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.anisotropy=4;return tex;
}
function geometryCleanup(root:T.Object3D){
  const geometries=new Set<T.BufferGeometry>(),materials=new Set<T.Material>();
  root.traverse(obj=>{if(obj instanceof T.Mesh||obj instanceof T.Points){geometries.add(obj.geometry);for(const mat of Array.isArray(obj.material)?obj.material:[obj.material])materials.add(mat);}});
  geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());
}

const fullscreenVertex=`
varying vec2 vUV;
void main(){vUV=uv;gl_Position=vec4(position.xy,0.,1.);}
`;
// Depth-limited world-space single-scattering raymarch and camera-velocity blur.
const fullscreenFragment=`
uniform sampler2D tScene;
uniform sampler2D tDepth;
uniform mat4 invViewProjection;
uniform mat4 prevViewProjection;
uniform vec3 eyePosition;
uniform vec3 accent;
uniform float motionStrength;
uniform float time;
uniform int marchSteps;
varying vec2 vUV;
float henyey(float x,float g){return (1.-g*g)/max(.12,pow(1.+g*g-2.*g*x,1.5));}
float coneLight(vec3 p,vec3 lamp,vec3 aim){
  vec3 v=p-lamp;float r=length(v);
  return smoothstep(.72,.95,dot(v/max(r,.001),aim))/(1.+.17*r*r);
}
void main(){
  float depth=texture2D(tDepth,vUV).r;
  vec4 world=invViewProjection*vec4(vUV*2.-1.,depth*2.-1.,1.);
  world/=max(world.w,.00001);
  vec3 displacement=world.xyz-eyePosition;
  vec3 ray=normalize(displacement);
  float distanceToSurface=min(length(displacement),29.);
  vec2 velocity=vec2(0.);
  if(depth<.99999){
    vec4 old=prevViewProjection*world;
    if(old.w>0.)velocity=clamp(vUV-(old.xy/old.w*.5+.5),vec2(-.018),vec2(.018))*motionStrength;
  }
  vec3 color=vec3(0.);
  for(int i=0;i<5;i++){
    float offset=float(i)/4.-.5;
    // Avoid smearing across unrelated foreground depth edges.
    vec2 sampleUV=clamp(vUV-velocity*offset,vec2(.001),vec2(.999));
    float sd=texture2D(tDepth,sampleUV).r;
    color+=texture2D(tScene,abs(sd-depth)>.018?vUV:sampleUV).rgb*.2;
  }
  float stepSize=distanceToSurface/float(marchSteps);
  float transmittance=1.;
  vec3 scattered=vec3(0.);
  float jitter=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453);
  for(int i=0;i<28;i++){
    if(i>=marchSteps)break;
    vec3 p=eyePosition+ray*(float(i)+.25+.5*jitter)*stepSize;
    float mist=.012*exp(-max(p.y,0.)*.6);
    float noise=.78+.22*sin(p.x*1.7+p.z*.72+sin(p.y*2.)+time*.09);
    vec3 a=vec3(-3.65,4.08,-3.05),b=vec3(3.65,4.08,-3.05);
    float lights=coneLight(p,a,normalize(vec3(.44,-1.,.22)))+coneLight(p,b,normalize(vec3(-.44,-1.,.22)));
    float sunbeam=smoothstep(0.,1.,-p.x+1.)*exp(-pow((p.y-2.4+p.x*.20)*.75,2.))*(1.-smoothstep(0.,5.,abs(p.z+1.8)));
    float density=mist*noise+.035*lights+.006*sunbeam;
    float phase=henyey(dot(ray,normalize(vec3(.35,-1.,.3))),.28);
    scattered+=transmittance*stepSize*noise*(vec3(.47,.62,.59)*mist*.25+vec3(1.,.63,.29)*lights*.073*phase+vec3(1.,.54,.19)*sunbeam*.0065);
    transmittance*=exp(-density*stepSize);
  }
  color=color*transmittance+scattered+accent*.004;
  gl_FragColor=vec4(color,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

export function createBarScene(mount:HTMLElement,options:Options):BarSceneHandle{
  const high=options.quality==='high'||options.quality==='ultra';const ultra=options.quality==='ultra',medium=options.quality==='medium';
  const renderer=new T.WebGLRenderer({alpha:false,antialias:false,powerPreference:'low-power'});
  renderer.debug.onShaderError=()=>{throw new Error('WebGL shader compilation failed');};
  renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=.91;
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true;
  renderer.domElement.setAttribute('aria-hidden','true');renderer.domElement.className='bar-scene-canvas';
  const scene=new T.Scene();scene.background=new T.Color('#9e6950');scene.fog=new T.FogExp2('#c68f61',.017);
  const camera=new T.PerspectiveCamera(42,1,.1,150);
  const rng=seeded(42);
  const pmrem=new T.PMREMGenerator(renderer);
  const environment=new RoomEnvironment();
  const envTarget=pmrem.fromScene(environment,.045);scene.environment=envTarget.texture;scene.environmentIntensity=.48;
  environment.dispose();pmrem.dispose();
  const sky=new Sky();sky.scale.setScalar(100);
  const skyU=sky.material.uniforms;skyU.turbidity.value=8;skyU.rayleigh.value=1.45;skyU.mieCoefficient.value=.007;skyU.mieDirectionalG.value=.85;skyU.sunPosition.value.set(-.69,.085,-.73).normalize();
  scene.add(sky);
  const woodTex=woodTexture();
  const normalCanvas=document.createElement('canvas');normalCanvas.width=normalCanvas.height=128;const normalCtx=normalCanvas.getContext('2d')!;const normalPixels=normalCtx.createImageData(128,128);const noise=seeded(993);for(let i=0;i<normalPixels.data.length;i+=4){normalPixels.data[i]=128+(noise()-.5)*22;normalPixels.data[i+1]=128+(noise()-.5)*22;normalPixels.data[i+2]=254;normalPixels.data[i+3]=255;}normalCtx.putImageData(normalPixels,0,0);const normalMap=new T.CanvasTexture(normalCanvas);normalMap.wrapS=normalMap.wrapT=T.RepeatWrapping;normalMap.repeat.set(3,3);normalMap.anisotropy=4;
  const mat=(color:T.ColorRepresentation,roughness=.72,metalness=0)=>new T.MeshStandardMaterial({color,roughness,metalness});
  const timber=new T.MeshStandardMaterial({color:'#bd8b58',map:woodTex,roughness:.48,metalness:.02});
  const darkWood=new T.MeshStandardMaterial({color:'#634129',map:woodTex,roughness:.66});
  const honeyWood=new T.MeshStandardMaterial({color:'#d09d65',map:woodTex,roughness:.54});
  const metal=mat('#293635',.34,.82);
  const brass=mat('#bd8541',.27,.73);
  const felt=mat('#d9a62a',.43);const plastic=mat('#e5b52f',.34);felt.normalMap=normalMap;felt.normalScale.set(.35,.35);plastic.normalMap=normalMap;plastic.normalScale.set(.20,.20);
  const stone=mat('#37433e',.77,.08);
  const tile=mat('#b19978',.51,.08);
  const soil=mat('#3e3027',.93);
  const leafA=mat('#3b6648',.85),leafB=mat('#79915b',.86);
  const lamps=new T.MeshStandardMaterial({color:'#ffe2aa',emissive:'#ffae53',emissiveIntensity:2.9,roughness:.36});
  const accentMat=new T.MeshStandardMaterial({color:options.hue,emissive:options.hue,emissiveIntensity:1.5,roughness:.5});
  const emissiveTarget=new T.Color(options.hue);
  const hemisphere=new T.HemisphereLight('#ffddae','#694022',.76);scene.add(hemisphere);
  const sun=new T.DirectionalLight('#ffb873',2.45);sun.position.set(-11,8,4);
  sun.castShadow=true;sun.shadow.mapSize.set(high?1536:768,high?1536:768);sun.shadow.camera.left=-10;sun.shadow.camera.right=10;sun.shadow.camera.top=10;sun.shadow.camera.bottom=-10;sun.shadow.camera.near=.5;sun.shadow.camera.far=35;sun.shadow.bias=-.00035;sun.shadow.normalBias=.025;scene.add(sun);
  const fill=new T.DirectionalLight('#ffd5a4',.42);fill.position.set(6,5,-7);scene.add(fill);
  const box=(parent:T.Object3D,x:number,y:number,z:number,w:number,h:number,d:number,m:T.Material,shadow=true)=>{
    const mesh=new T.Mesh(new T.BoxGeometry(w,h,d),m);mesh.position.set(x,y,z);mesh.castShadow=shadow;mesh.receiveShadow=true;parent.add(mesh);return mesh;
  };
  const cyl=(parent:T.Object3D,x:number,y:number,z:number,r1:number,r2:number,h:number,m:T.Material,segments=24,shadow=true)=>{
    const mesh=new T.Mesh(new T.CylinderGeometry(r1,r2,h,segments),m);mesh.position.set(x,y,z);mesh.castShadow=shadow;mesh.receiveShadow=true;parent.add(mesh);return mesh;
  };
  const ring=(parent:T.Object3D,x:number,y:number,z:number,r:number,tube:number,m:T.Material)=>{
    const mesh=new T.Mesh(new T.TorusGeometry(r,tube,8,high?64:36),m);mesh.rotation.x=Math.PI/2;mesh.position.set(x,y,z);mesh.receiveShadow=true;parent.add(mesh);return mesh;
  };
  // Slope masking: normals of the sculpted terrain control the rock/grass blend.
  const terrainGeo=new T.PlaneGeometry(80,80,high?80:48,high?80:48);terrainGeo.rotateX(-Math.PI/2);
  const positions=terrainGeo.attributes.position;
  for(let i=0;i<positions.count;i++){
    const x=positions.getX(i),z=positions.getZ(i);const outer=clamp((Math.hypot(x*.9,z)-10)/14,0,1);
    positions.setY(i,-.45+outer*(1.6+1.8*Math.sin(x*.24)*Math.cos(z*.26)+.8*Math.sin(z*.68+x*.31)));
  }
  terrainGeo.computeVertexNormals();
  const terrainMat=mat('#ffffff',.94);
  terrainMat.onBeforeCompile=shader=>{
    shader.vertexShader='varying float vSlope; varying vec3 vTerrain;\n'+shader.vertexShader;
    shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvSlope=dot(normalize(mat3(modelMatrix)*normal),vec3(0.,1.,0.));vTerrain=(modelMatrix*vec4(position,1.)).xyz;');
    shader.fragmentShader='varying float vSlope; varying vec3 vTerrain;\n'+shader.fragmentShader;
    shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\nfloat cover=smoothstep(.66,.91,vSlope);float grain=.91+.09*sin(vTerrain.x*8.+sin(vTerrain.z*7.));diffuseColor.rgb*=mix(vec3(.18,.155,.12),vec3(.13,.24,.13),cover)*grain;');
  };
  const terrain=new T.Mesh(terrainGeo,terrainMat);terrain.receiveShadow=true;scene.add(terrain);
  // Raised patio and physically rendered floor with a wet planar mirror strip.
  box(scene,0,-.07,0,17,.28,15,tile,false);
  const mirror=new Reflector(new T.PlaneGeometry(15.8,13.2),{color:0x8c755c,textureWidth:high?768:320,textureHeight:high?768:320,clipBias:.003,multisample:0});
  mirror.rotation.x=-Math.PI/2;mirror.position.y=.081;scene.add(mirror);
  const grout=mat('#614939',.89);
  for(let i=-7;i<=7;i++)box(scene,i,.089,0,.018,.006,13.1,grout,false);
  for(let i=-6;i<=6;i++)box(scene,0,.09,i,15.7,.006,.018,grout,false);
  for(const x of [-8.2,8.2])box(scene,x,.1,0,.28,.15,14.6,stone);
  for(const z of [-7.2,7.2])box(scene,0,.1,z,16.6,.15,.26,stone);
  // Bar table: pedestal, four supports, polished wood, felt and brass inlay.
  const table=new T.Group();table.scale.set(.69,1,.69);scene.add(table);
  cyl(table,0,.23,0,1.22,1.37,.22,metal,48);
  cyl(table,0,.82,0,.25,.36,1.13,metal);
  ring(table,0,.5,0,.84,.045,brass);
  for(let i=0;i<4;i++){const leg=box(table,0,.34,0,1.52,.14,.15,metal);leg.rotation.y=i*Math.PI/2;leg.position.set(Math.cos(i*Math.PI/2)*.52,.34,-Math.sin(i*Math.PI/2)*.52);}
  cyl(table,0,1.44,0,2.4,2.4,.20,plastic,high?80:48);
  cyl(table,0,1.55,0,2.23,2.23,.026,felt,high?80:48);
  ring(table,0,1.565,0,2.27,.025,plastic);
  for(let i=-3;i<=3;i++){const p=i*.55;const len=2*Math.sqrt(2.15*2.15-p*p);box(table,p,1.565,0,.012,.005,len,brass,false);box(table,0,1.566,p,len,.005,.012,brass,false);}
  ring(table,0,1.38,0,2.35,.019,accentMat);
  // Chairs face the table; all geometry is generated locally.
  for(const phi of [0,Math.PI/2,Math.PI,Math.PI*1.5]){
    const chair=new T.Group();chair.position.set(Math.sin(phi)*2.17,0,Math.cos(phi)*2.17);chair.rotation.y=phi;scene.add(chair);
    box(chair,0,.82,0,1.12,.16,.94,plastic);
    for(const x of [-.39,.39])for(const z of [-.33,.35]){
      const leg=box(chair,x,.45,z,.13,.72,.13,plastic);leg.rotation.z=x>0?-.055:.055;
    }
    for(const x of [-.49,.49]){box(chair,x,1.25,.42,.14,.94,.15,plastic);box(chair,x,1.13,.02,.13,.12,.82,plastic);box(chair,x,.96,-.31,.13,.35,.13,plastic);}
    const crest= new T.Mesh(new T.TorusGeometry(.52,.075,10,32,Math.PI),plastic);crest.position.set(0,1.34,.42);crest.scale.y=.64;crest.castShadow=true;chair.add(crest);
    for(let i=-2;i<=2;i++)box(chair,i*.17,1.34,.42,.105,.69,.115,plastic);
    box(chair,0,1.02,.42,.98,.13,.15,plastic);
  }
  // Glassware, coasters and decorative bottles; never pretend to be playable cards.
  const glass= new T.MeshPhysicalMaterial({color:'#a6cfb4',metalness:.08,roughness:.12,transparent:true,opacity:.65,clearcoat:1});
  const liquid=mat('#c88c3a',.23,.05);
  for(const [x,z] of [[-1.48,-1.05],[1.48,-1.05]]){
    cyl(table,x,1.58,z,.28,.28,.032,darkWood);
    cyl(table,x,1.79,z,.16,.12,.37,glass,24,false);
    cyl(table,x,1.72,z,.135,.105,.22,liquid,24,false);
    ring(table,x,1.98,z,.158,.012,brass);
  }
  // Original neighborhood bar: tiled walls, service opening, fridges and street frontage.
  const plaster=mat('#c78f54',.9),wallTile=mat('#d8be80',.59),brick=mat('#8d5137',.85),street=mat('#70645b',.92);
  box(scene,0,2.6,-7.45,17,5.2,.25,plaster);
  box(scene,7.9,2.6,0,.25,5.2,15,plaster);
  box(scene,0,5.28,-2.4,17,.2,10,plaster);
  const tileBatch=new T.InstancedMesh(new T.BoxGeometry(1,1,1),wallTile,5*(31+25));let tileIndex=0;const tileTransform=new T.Object3D();wallTile.normalMap=normalMap;wallTile.normalScale.set(.27,.27);
  for(let row=0;row<5;row++){
    for(let col=-15;col<=15;col++){tileTransform.position.set(col*.52,.33+row*.5,-7.29);tileTransform.scale.set(.49,.47,.035);tileTransform.updateMatrix();tileBatch.setMatrixAt(tileIndex,tileTransform.matrix);tileBatch.setColorAt(tileIndex++,new T.Color().setRGB(.93+rng()*.07,.89+rng()*.11,.84+rng()*.16));}
    for(let col=-12;col<=12;col++){tileTransform.position.set(7.75,.33+row*.5,col*.56);tileTransform.scale.set(.035,.47,.53);tileTransform.updateMatrix();tileBatch.setMatrixAt(tileIndex,tileTransform.matrix);tileBatch.setColorAt(tileIndex++,new T.Color().setRGB(.93+rng()*.07,.89+rng()*.11,.84+rng()*.16));}
  }tileBatch.receiveShadow=true;scene.add(tileBatch);
  for(const z of [-6.9,-1.1,5.7])box(scene,-7.7,2.55,z,.30,5.1,.38,brick);
  box(scene,-7.7,4.82,0,.34,.6,14.7,darkWood);
  for(let i=0;i<5;i++)box(scene,-7.48,4.55+i*.1,0,.10,.07,14.5,honeyWood,false);
  box(scene,-12,-.18,0,7,.15,32,street,false);
  box(scene,-9,.02,0,1.4,.24,32,stone,false);
  for(let i=0;i<4;i++){
    const x=-16,z=-10+i*7.1,facade=mat(['#b57951','#d9b264','#b56b53','#a5a682'][i],.9);
    box(scene,x,2.7,z,3.7,5.6,6.7,facade);
    for(const dx of [-1.65,1.65])for(const dz of [-1.5,1.5])box(scene,x+dx,3.9,z+dz,.10,1.25,.9,metal,false);
    box(scene,x+1.88,1.2,z,.1,2.1,3.4,metal,false);
    box(scene,x+2.0,2.55,z,.55,.2,4.0,brick);
  }
  for(const [x,color] of [[-5.9,'#c15b36'],[5.9,'#cfb23f']] as const){
    const fridge=mat(color,.36,.12),inner=mat('#423a2c',.59);
    box(scene,x,1.7,-6.65,1.4,3.15,1.12,fridge);
    box(scene,x,1.9,-6.04,1.17,2.35,.08,inner);
    for(let r=0;r<4;r++){
      box(scene,x,.93+r*.60,-5.98,1.1,.055,.15,fridge,false);
      for(let c=0;c<5;c++){const can=mat(['#ca4832','#e8c446','#707b56','#a0b8ac','#8e5a3d'][c],.32,.32);cyl(scene,x-.42+c*.21,1.12+r*.60,-5.94,.073,.073,.31,can,10,false);}
    }
    box(scene,x,1.9,-5.86,1.15,2.36,.035,new T.MeshPhysicalMaterial({color:'#f5d6a1',transparent:true,opacity:.17,roughness:.17,metalness:.16}),false);
    box(scene,x+.59,1.8,-5.78,.045,.64,.05,metal,false);
    for(let k=0;k<3;k++)box(scene,x,.39+k*.085,-6.06,.92,.03,.04,metal,false);
  }
  // A chalkboard menu and simple wall clock with original styling.
  const signCanvas=document.createElement('canvas');signCanvas.width=512;signCanvas.height=320;const signCtx=signCanvas.getContext('2d');
  if(signCtx){signCtx.fillStyle='#28382e';signCtx.fillRect(0,0,512,320);signCtx.strokeStyle='#e3ba78';signCtx.lineWidth=10;signCtx.strokeRect(9,9,494,302);signCtx.fillStyle='#f5dcaa';signCtx.textAlign='center';signCtx.font='bold 42px sans-serif';signCtx.fillText('BOTECO DA MESA',256,67);signCtx.font='28px sans-serif';signCtx.fillText('Porções • Café • Refri',256,132);signCtx.fillText('Boa partida, gente!',256,193);signCtx.font='22px sans-serif';signCtx.fillText('DESDE 2026',256,261);}
  const signTex=new T.CanvasTexture(signCanvas);signTex.colorSpace=T.SRGBColorSpace;
  box(scene,0,4.13,-7.23,3.6,1.2,.12,new T.MeshStandardMaterial({map:signTex,roughness:.85}),false);
  // Back counter, slatted cladding, shelves, glass bottles and bar stools.
  box(scene,0,.78,-6.15,7.6,1.38,1.12,darkWood);
  box(scene,0,1.54,-6.15,7.96,.18,1.4,honeyWood);
  for(let i=-17;i<=17;i++)box(scene,i*.21,.78,-5.56,.13,1.22,.06,timber,false);
  box(scene,0,.32,-5.48,7.32,.07,.07,brass);
  for(const x of [-4.05,4.05])box(scene,x,2.12,-7.0,.16,4.1,.18,metal);
  for(const y of [1.89,2.65,3.4]){
    box(scene,0,y,-7.02,7.9,.095,.6,darkWood);
    box(scene,0,y-.06,-6.77,7.7,.026,.018,accentMat,false);
  }
  const bottles=['#426d54','#9c6237','#5b8f96','#896d49','#829d63'].map(c=>mat(c,.24,.08));
  for(let i=0;i<27;i++){
    const col=i%9,row=Math.floor(i/9),x=-3.25+col*.81,z=-6.96+rng()*.15,y=1.95+row*.755;
    const r=.095+rng()*.035,h=.24+rng()*.16;
    cyl(scene,x,y+h/2,z,r,r,h,bottles[i%5],12,false);cyl(scene,x,y+h+.09,z,r*.48,r*.7,.2,bottles[i%5],12,false);cyl(scene,x,y+h+.2,z,r*.53,r*.53,.05,brass,10,false);
  }
  for(const x of [-2.8,0,2.8]){
    cyl(scene,x,.2,-4.65,.34,.43,.18,metal);
    cyl(scene,x,.55,-4.65,.075,.1,.75,metal);
    cyl(scene,x,.96,-4.65,.41,.41,.12,honeyWood);
    ring(scene,x,.46,-4.65,.28,.025,brass);
  }
  // Pendant lamps cast warm light, with visible emissive bulbs.
  for(const x of [-3.65,3.65]){
    box(scene,x,2.2,-3.05,.12,4.2,.12,metal);
    box(scene,x,4.2,-3.05,.72,.09,.12,metal);
    const shade=cyl(scene,x,4.04,-3.05,.22,.51,.22,brass,28);shade.castShadow=false;
    const bulb=new T.Mesh(new T.SphereGeometry(.18,16,12),lamps);bulb.position.set(x,3.91,-3.05);scene.add(bulb);
    const light=new T.SpotLight('#ffc374',34,12,Math.PI*.32,.6,2);light.position.set(x,4.08,-3.05);light.target.position.set(x*.25,0,-1.9);scene.add(light,light.target);
  }
  // Additional original neighborhood-bar props: stacked returnable crates, CRT, pool table.
  const crateMat=[mat('#ba4732',.62),mat('#d8a736',.56),mat('#588271',.67)];
  for(let i=0;i<4;i++){const m=crateMat[i%3],x=-5.25,z=-3.95,y=.25+i*.47;
    box(scene,x,y,z,.94,.43,.65,m);for(const k of [-1,1])box(scene,x+k*.31,y+.10,z+.333,.13,.15,.016,metal,false);box(scene,x,y+.17,z+.34,.80,.07,.055,m,false);}
  const crt=mat('#777260',.61),screen= new T.MeshStandardMaterial({color:'#536f78',roughness:.25,emissive:'#2c4953',emissiveIntensity:.35});
  box(scene,4.73,3.55,-6.72,1.18,.91,.70,crt);box(scene,4.64,3.57,-6.34,.78,.61,.08,screen);box(scene,5.16,3.57,-6.33,.15,.61,.09,darkWood);
  const pool=new T.Group();pool.position.set(4.72,0,-2.94);pool.rotation.y=Math.PI/2;scene.add(pool);
  const poolFelt=mat('#395d47',.86);box(pool,0,1.03,0,2.64,.27,1.36,darkWood);
  box(pool,0,1.19,0,2.40,.08,1.12,poolFelt);
  for(const px of [-1.22,1.22])box(pool,px,1.26,0,.16,.14,1.40,timber);for(const pz of [-.64,.64])box(pool,0,1.26,pz,2.48,.14,.15,timber);
  for(const px of [-1.0,1.0])for(const pz of [-.46,.46])box(pool,px,.57,pz,.23,.95,.23,darkWood);
  for(let i=0;i<8;i++){const b=new T.Mesh(new T.SphereGeometry(.038,10,8),mat(['#e8d9aa','#a5402d','#d3ac2e','#315e72'][i%4],.24));b.position.set((i%4)*.10-.32,1.26,(Math.floor(i/4)-.5)*.12);pool.add(b);}
  for(const z of [-2.2,-5.0]){box(scene,0,5.13,z,2.5,.13,.24,metal,false);box(scene,0,5.04,z,2.30,.07,.16,lamps,false);}
  // String lights over the bar and low plants around the patio.
  const wirePoints:T.Vector3[]=[];for(let i=0;i<=32;i++){const x=-7+i*14/32;wirePoints.push(new T.Vector3(x,4.5-.72*Math.sin(i/32*Math.PI),-5.7));}
  const wire=new T.Line(new T.BufferGeometry().setFromPoints(wirePoints),new T.LineBasicMaterial({color:'#26332e'}));scene.add(wire);
  for(let i=0;i<17;i++){const x=-7+i*14/16;const orb=new T.Mesh(new T.SphereGeometry(.067,10,8),lamps);orb.position.set(x,4.4-.72*Math.sin(i/16*Math.PI),-5.7);scene.add(orb);}
  const plant=(x:number,z:number)=>{
    cyl(scene,x,.36,z,.43,.31,.56,stone,18);
    cyl(scene,x,.65,z,.39,.38,.055,soil,18,false);
    for(let i=0;i<9;i++){
      const a=i*2.4,rad=.18+rng()*.26,h=.56+rng()*.66;
      const l=new T.Mesh(new T.SphereGeometry(1,8,6),i%2?leafA:leafB);l.scale.set(.14,h*.51,.075);l.position.set(x+Math.sin(a)*rad,.63+h*.48,z+Math.cos(a)*rad);l.rotation.z=Math.sin(a)*.64;l.rotation.x=Math.cos(a)*.64;l.castShadow=true;scene.add(l);
    }
  };
  for(const [x,z] of [[-6,-4.5],[6,-4.5],[-6.8,2.5],[6.8,2.5],[-6.8,6],[6.8,6]])plant(x,z);
  // GPU particles: one draw call; all drift and flicker evaluated in vertex shader.
  const count=high?330:125,particleGeo=new T.BufferGeometry(),particlePos=new Float32Array(count*3),seeds=new Float32Array(count);
  for(let i=0;i<count;i++){particlePos[i*3]=(rng()-.5)*16;particlePos[i*3+1]=.3+rng()*5.5;particlePos[i*3+2]=(rng()-.5)*13;seeds[i]=rng();}
  particleGeo.setAttribute('position',new T.BufferAttribute(particlePos,3));particleGeo.setAttribute('aSeed',new T.BufferAttribute(seeds,1));
  const particleMat=new T.ShaderMaterial({uniforms:{time:{value:0},pixelRatio:{value:1}},vertexShader:`
    uniform float time;uniform float pixelRatio;attribute float aSeed;varying float glow;
    void main(){vec3 p=position;p.x+=sin(time*.28+aSeed*38.)*.48;p.y+=cos(time*.24+aSeed*33.)*.28;p.z+=sin(time*.18+aSeed*11.)*.47;vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;glow=.18+.55*pow(.5+.5*sin(time*.8+aSeed*82.),2.);gl_PointSize=clamp((12.+aSeed*10.)*pixelRatio/max(1.,-mv.z),1.,5.);}
  `,fragmentShader:`
    varying float glow;void main(){float r=length(gl_PointCoord-.5)*2.;float a=pow(max(0.,1.-r),2.)*glow;gl_FragColor=vec4(1.,.81,.45,a);}
  `,transparent:true,depthWrite:false,blending:T.AdditiveBlending});
  const particles=new T.Points(particleGeo,particleMat);particles.frustumCulled=false;scene.add(particles);
  // Retain depth for reprojection-based motion blur and depth-aware volumetric integration.
  const depth=new T.DepthTexture(1,1,T.UnsignedIntType);
  const target=new T.WebGLRenderTarget(1,1,{samples:ultra?4:high?2:0,type:renderer.extensions.has('EXT_color_buffer_float')?T.HalfFloatType:T.UnsignedByteType,depthTexture:depth,depthBuffer:true});
  const screenScene=new T.Scene(),screenCamera=new T.OrthographicCamera(-1,1,1,-1,0,1);
  const postMaterial=new T.ShaderMaterial({uniforms:{tScene:{value:target.texture},tDepth:{value:depth},invViewProjection:{value:new T.Matrix4()},prevViewProjection:{value:new T.Matrix4()},eyePosition:{value:new T.Vector3()},accent:{value:new T.Color(options.hue)},motionStrength:{value:0},time:{value:0},marchSteps:{value:ultra?28:high?22:medium?16:12}},vertexShader:fullscreenVertex,fragmentShader:fullscreenFragment,depthTest:false,depthWrite:false});
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),postMaterial);quad.frustumCulled=false;screenScene.add(quad);
  const prev=new T.Matrix4(),vp=new T.Matrix4();const startTime=performance.now();let first=true,dead=false,frame=0,lastTime=0,playing=options.playing,eventKey=options.eventKey,impulse=0;
  const base=new T.Vector3(),focus=new T.Vector3(),targetCamera=new T.Vector3();
  let spatial:ReturnType<typeof createSpatialTable>|null=null;let adaptiveRatio=1,measured=0,frameSum=0;
  const resize=()=>{
    const w=Math.max(1,mount.clientWidth),h=Math.max(1,mount.clientHeight);
    const maxPixels=ultra?2200000:high?1450000:medium?850000:500000;
    const ratio=Math.min(window.devicePixelRatio||1,ultra?1.65:high?1.25:medium?1:.85,Math.sqrt(maxPixels/(w*h)))*adaptiveRatio;
    renderer.setPixelRatio(ratio);renderer.setSize(w,h,false);target.setSize(Math.max(1,Math.round(w*ratio)),Math.max(1,Math.round(h*ratio)));
    camera.aspect=w/h;camera.updateProjectionMatrix();particleMat.uniforms.pixelRatio.value=ratio;first=true;
  };
  const render=(now:number)=>{
    if(dead)return;
    const time=options.reduced?0:(now-startTime)/1000;
    const dt=clamp((now-lastTime)/1000,0,.1);if(options.adaptive&&!options.reduced&&!first){measured++;frameSum+=dt;if(measured>=42){const avg=frameSum/measured;const next=avg>.055?Math.max(.65,adaptiveRatio*.88):avg<.024?Math.min(1,adaptiveRatio+.04):adaptiveRatio;measured=0;frameSum=0;if(next!==adaptiveRatio){adaptiveRatio=next;resize();}}}
    if(playing){base.set(0,2.40,2.65);focus.set(0,1.52,-1.06);camera.fov=camera.aspect<.82?78:57;}else{base.set(5.5,4.8,9.5);focus.set(0,1.3,-1.5);camera.fov=42;}camera.updateProjectionMatrix();
    // Mild, bounded camera drift; never moves the interactive DOM cards.
    targetCamera.copy(base);
    if(!options.reduced){targetCamera.x+=Math.sin(time*.24)*(playing?.015:.35)+impulse*(playing?.025:.38);targetCamera.y+=Math.sin(time*.17)*(playing?.012:.09);targetCamera.z+=Math.cos(time*.2)*(playing?.012:.12);impulse*=Math.exp(-dt*3.8);}
    if(first||options.reduced)camera.position.copy(targetCamera);else camera.position.lerp(targetCamera,1-Math.exp(-dt*4));
    camera.lookAt(focus);camera.updateMatrixWorld();spatial?.tick(dt,time);vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    postMaterial.uniforms.invViewProjection.value.copy(vp).invert();postMaterial.uniforms.prevViewProjection.value.copy(first?vp:prev);
    postMaterial.uniforms.eyePosition.value.copy(camera.position);postMaterial.uniforms.motionStrength.value=options.reduced||first?0:high?.8:.5;
    postMaterial.uniforms.time.value=time;particleMat.uniforms.time.value=time;
    accentMat.color.lerp(emissiveTarget,.09);accentMat.emissive.lerp(emissiveTarget,.09);postMaterial.uniforms.accent.value.copy(accentMat.emissive);
    if(playing&&(high||first||impulse>.05))renderer.shadowMap.needsUpdate=true;
    renderer.setRenderTarget(target);renderer.render(scene,camera);renderer.setRenderTarget(null);renderer.render(screenScene,screenCamera);
    first=false;prev.copy(vp);lastTime=now;
  };
  const safeRender=(now:number)=>{try{render(now);}catch{dead=true;options.onFailure();}};
  const tick=(now:number)=>{frame=0;if(dead||document.hidden||options.reduced)return;if(now-lastTime>=1000/(ultra?60:high?45:medium?36:30)-1)safeRender(now);if(!dead)frame=requestAnimationFrame(tick);};
  const wake=()=>{if(dead||document.hidden)return;if(options.reduced){safeRender(performance.now());return;}if(!frame)frame=requestAnimationFrame(tick);};
  const visibility=()=>{if(document.hidden){cancelAnimationFrame(frame);frame=0;}else{first=true;wake();}};
  const onResize=()=>{resize();if(options.reduced)safeRender(performance.now());};
  const onLost=(e:Event)=>{e.preventDefault();dead=true;cancelAnimationFrame(frame);options.onFailure();};
  mount.appendChild(renderer.domElement);renderer.domElement.addEventListener('webglcontextlost',onLost);
  spatial=createSpatialTable(scene,camera,renderer.domElement,{reduced:options.reduced,onModels:()=>{renderer.shadowMap.needsUpdate=true;options.onModels();},onFailure:options.onFailure,onInvalidate:()=>{if(options.reduced&&!dead){renderer.shadowMap.needsUpdate=true;safeRender(performance.now());}else wake();},actions:options.actions});
  const observer=new ResizeObserver(onResize);observer.observe(mount);document.addEventListener('visibilitychange',visibility);
  resize();spatial.sync(options.spatial);safeRender(performance.now());if(!dead){options.onReady();wake();}
  return {update(nextPlaying,hue,nextKey,nextSpatial){playing=nextPlaying;spatial?.sync(nextSpatial);emissiveTarget.set(hue);if(nextKey!==eventKey){eventKey=nextKey;impulse=1;}if(options.reduced){accentMat.color.copy(emissiveTarget);accentMat.emissive.copy(emissiveTarget);safeRender(performance.now());}},
    dispose(){dead=true;cancelAnimationFrame(frame);observer.disconnect();document.removeEventListener('visibilitychange',visibility);renderer.domElement.removeEventListener('webglcontextlost',onLost);spatial?.dispose();mirror.dispose();geometryCleanup(scene);geometryCleanup(screenScene);wire.geometry.dispose();wire.material.dispose();woodTex?.dispose();normalMap.dispose();signTex.dispose();envTarget.dispose();target.dispose();depth.dispose();renderer.dispose();renderer.domElement.remove();}
  };
}
