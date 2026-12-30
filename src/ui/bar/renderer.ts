import * as T from 'three';
import {Reflector} from 'three/addons/objects/Reflector.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {Sky} from 'three/addons/objects/Sky.js';
import {loadBarProps} from './props';
import {loadStreetSurfaces,surfacePlane} from './streetSurfaces';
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
  const scene=new T.Scene();scene.background=new T.Color('#9e6950');scene.fog=new T.FogExp2('#c8a88e',.012);
  const camera=new T.PerspectiveCamera(42,1,.1,150);
  const rng=seeded(42);
  const pmrem=new T.PMREMGenerator(renderer);
  const environment=new RoomEnvironment();
  const envTarget=pmrem.fromScene(environment,.045);scene.environment=envTarget.texture;scene.environmentIntensity=.48;
  environment.dispose();pmrem.dispose();
  const sky=new Sky();sky.scale.setScalar(100);
  const skyU=sky.material.uniforms;skyU.turbidity.value=4.8;skyU.rayleigh.value=2.05;skyU.mieCoefficient.value=.0045;skyU.mieDirectionalG.value=.8;skyU.sunPosition.value.set(-.84,.31,.45).normalize();
  scene.add(sky);
  const woodTex=woodTexture();
  const normalCanvas=document.createElement('canvas');normalCanvas.width=normalCanvas.height=128;const normalCtx=normalCanvas.getContext('2d')!;const normalPixels=normalCtx.createImageData(128,128);const noise=seeded(993);for(let i=0;i<normalPixels.data.length;i+=4){normalPixels.data[i]=128+(noise()-.5)*22;normalPixels.data[i+1]=128+(noise()-.5)*22;normalPixels.data[i+2]=254;normalPixels.data[i+3]=255;}normalCtx.putImageData(normalPixels,0,0);const normalMap=new T.CanvasTexture(normalCanvas);normalMap.wrapS=normalMap.wrapT=T.RepeatWrapping;normalMap.repeat.set(3,3);normalMap.anisotropy=4;
  const mat=(color:T.ColorRepresentation,roughness=.72,metalness=0)=>new T.MeshStandardMaterial({color,roughness,metalness});
  const darkWood=new T.MeshStandardMaterial({color:'#634129',map:woodTex,roughness:.66});
  const honeyWood=new T.MeshStandardMaterial({color:'#d09d65',map:woodTex,roughness:.54});
  const metal=mat('#293635',.34,.82);
  const brass=mat('#bd8541',.27,.73);
  const stone=mat('#37433e',.77,.08);
  const tile=mat('#c9ad92',.86,0);
  const asphalt=mat('#9e9c99',.97,0),pavement=mat('#c7bfae',.91,0);
  tile.envMapIntensity=.22;asphalt.envMapIntensity=.15;pavement.envMapIntensity=.14;
  const lamps=new T.MeshStandardMaterial({color:'#ffe2aa',emissive:'#ffae53',emissiveIntensity:2.9,roughness:.36});
  const accentMat=new T.MeshStandardMaterial({color:options.hue,emissive:options.hue,emissiveIntensity:1.5,roughness:.5});
  const emissiveTarget=new T.Color(options.hue);
  const hemisphere=new T.HemisphereLight('#ffddae','#694022',.76);scene.add(hemisphere);
  const sun=new T.DirectionalLight('#ffb873',2.45);sun.position.set(-30,21.82,10.91);
  sun.castShadow=true;sun.shadow.mapSize.set(high?2048:1024,high?2048:1024);sun.shadow.camera.left=-17;sun.shadow.camera.right=17;sun.shadow.camera.top=16;sun.shadow.camera.bottom=-14;sun.shadow.camera.near=.5;sun.shadow.camera.far=70;sun.shadow.bias=-.00035;sun.shadow.normalBias=.025;scene.add(sun);
  const fill=new T.DirectionalLight('#ffd5a4',.42);fill.position.set(6,5,-7);scene.add(fill);
  const box=(parent:T.Object3D,x:number,y:number,z:number,w:number,h:number,d:number,m:T.Material,shadow=true)=>{
    const mesh=new T.Mesh(new T.BoxGeometry(w,h,d),m);mesh.position.set(x,y,z);mesh.castShadow=shadow;mesh.receiveShadow=true;parent.add(mesh);return mesh;
  };
  const cyl=(parent:T.Object3D,x:number,y:number,z:number,r1:number,r2:number,h:number,m:T.Material,segments=24,shadow=true)=>{
    const mesh=new T.Mesh(new T.CylinderGeometry(r1,r2,h,segments),m);mesh.position.set(x,y,z);mesh.castShadow=shadow;mesh.receiveShadow=true;parent.add(mesh);return mesh;
  };
  // Slope masking: normals of the sculpted terrain control the rock/grass blend.
  const terrainGeo=new T.PlaneGeometry(80,80,high?80:48,high?80:48);terrainGeo.rotateX(-Math.PI/2);
  const positions=terrainGeo.attributes.position;
  for(let i=0;i<positions.count;i++){
    const x=positions.getX(i),z=positions.getZ(i);const edge=Math.max(Math.abs(z)-30,x-13,-x-35);const outer=clamp(edge/11,0,1);const blend=outer*outer*(3-2*outer);
    // Keep the complete urban lot, sidewalks and street below their finished surfaces.
    positions.setY(i,-.50+blend*(1.6+1.1*Math.sin(x*.24)*Math.cos(z*.26)+.6*Math.sin(z*.68+x*.31)));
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
  // Real rough terracotta rather than a wall-to-wall mirror. The tile texture supplies joints and weathering.
  box(scene,0,-.07,0,17,.28,15,stone,false);
  surfacePlane(scene,tile,0,.076,0,16.75,14.75,2.25);
  for(const x of [-8.2,8.2])box(scene,x,.1,0,.20,.13,14.6,stone);
  for(const z of [-7.2,7.2])box(scene,0,.1,z,16.6,.13,.20,stone);
  // Localized puddle keeps planar reflections as an environmental detail, not a mirrored floor.
  const wet=new T.Shape();wet.moveTo(-.46,-1.05);wet.bezierCurveTo(-.88,-.65,-.70,.28,-.40,.73);wet.bezierCurveTo(-.2,1.16,.38,1.22,.61,.65);wet.bezierCurveTo(.86,.15,.40,-.25,.52,-.70);wet.bezierCurveTo(.60,-1.15,-.12,-1.22,-.46,-1.05);
  const mirror=new Reflector(new T.ShapeGeometry(wet,18),{color:0x514d46,textureWidth:high?512:256,textureHeight:high?512:256,clipBias:.003,multisample:0});
  mirror.rotation.x=-Math.PI/2;mirror.position.set(-12.3,-.096,2.9);scene.add(mirror);
  // Furniture and detailed accessories are loaded from locally vendored CC0 GLBs.
  // Original neighborhood bar: tiled walls, service opening, fridges and street frontage.
  const plaster=mat('#c99b72',.92),wallTile=mat('#d8be80',.68),brick=mat('#8d5137',.85);
  plaster.envMapIntensity=.22;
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
  // Textured asphalt road and pavements: continuous real-world UVs, raised curb and faded markings.
  surfacePlane(scene,asphalt,-12.8,-.10,0,6.80,65,2.6);
  for(const [x,w] of [[-8.83,1.14],[-17.22,2.06],[-24.50,12.50]]){
    box(scene,x,-.16,0,w,.28,65,stone,false);
    surfacePlane(scene,pavement,x,-.013,0,w,65,2.05);
  }
  const curb=mat('#9e9688',.89,0);curb.envMapIntensity=.14;
  for(const x of [-9.43,-16.20])box(scene,x,-.045,0,.15,.16,65,curb,false);
  const markings=new T.MeshStandardMaterial({color:'#d6bc70',roughness:.95,metalness:0,transparent:true,opacity:.62,depthWrite:false});
  for(let z=-27;z<30;z+=4.8)surfacePlane(scene,markings,-12.8,-.097,z,.095,2.4,1);
  // Drain slots at intervals along the curb and suspended neighborhood power lines.
  const drainMat=mat('#48413a',.85,.12);
  for(const z of [-11,3,17]){
    box(scene,-9.63,-.095,z,.32,.013,.56,drainMat,false);
    for(let i=-3;i<=3;i++)box(scene,-9.63,-.082,z+i*.068,.27,.009,.027,curb,false);
  }
  const cableMat=new T.MeshStandardMaterial({color:'#302b27',roughness:.78});
  for(let i=0;i<3;i++)for(const z of [-16,0]){
    const x=-17.30+(i-1)*.61,y=7.33-i*.15;
    const curve=new T.QuadraticBezierCurve3(new T.Vector3(x,y,z),new T.Vector3(x,y-.85,z+8),new T.Vector3(x,y,z+16));
    const cable=new T.Mesh(new T.TubeGeometry(curve,24,.018,5,false),cableMat);cable.castShadow=false;scene.add(cable);
  }
  // Building facades, power poles and streetlights are proper GLB assets loaded alongside the bar furniture.
  // A chalkboard menu and simple wall clock with original styling.
  const signCanvas=document.createElement('canvas');signCanvas.width=512;signCanvas.height=320;const signCtx=signCanvas.getContext('2d');
  if(signCtx){signCtx.fillStyle='#28382e';signCtx.fillRect(0,0,512,320);signCtx.strokeStyle='#e3ba78';signCtx.lineWidth=10;signCtx.strokeRect(9,9,494,302);signCtx.fillStyle='#f5dcaa';signCtx.textAlign='center';signCtx.font='bold 42px sans-serif';signCtx.fillText('BOTECO DA MESA',256,67);signCtx.font='28px sans-serif';signCtx.fillText('Porções • Café • Refri',256,132);signCtx.fillText('Boa partida, gente!',256,193);signCtx.font='22px sans-serif';signCtx.fillText('DESDE 2026',256,261);}
  const signTex=new T.CanvasTexture(signCanvas);signTex.colorSpace=T.SRGBColorSpace;
  box(scene,0,4.13,-7.23,3.6,1.2,.12,new T.MeshStandardMaterial({map:signTex,roughness:.85}),false);
  // Architectural shelves; glassware and counter are authored GLB models.
  for(const x of [-4.05,4.05])box(scene,x,2.12,-7.0,.16,4.1,.18,metal);
  for(const y of [1.89,2.65,3.4]){
    box(scene,0,y,-7.02,7.9,.095,.6,darkWood);
    box(scene,0,y-.06,-6.77,7.7,.026,.018,accentMat,false);
  }
  // Pendant lamps cast warm light, with visible emissive bulbs.
  for(const x of [-3.65,3.65]){
    box(scene,x,4.65,-3.05,.055,1.03,.055,metal,false);
    const shade=cyl(scene,x,4.04,-3.05,.22,.51,.22,brass,28);shade.castShadow=false;
    const bulb=new T.Mesh(new T.SphereGeometry(.18,16,12),lamps);bulb.position.set(x,3.91,-3.05);scene.add(bulb);
    const light=new T.SpotLight('#ffc374',34,12,Math.PI*.32,.6,2);light.position.set(x,4.08,-3.05);light.target.position.set(x*.25,0,-1.9);scene.add(light,light.target);
  }
  for(const z of [-2.2,-5.0]){box(scene,0,5.13,z,2.5,.13,.24,metal,false);box(scene,0,5.04,z,2.30,.07,.16,lamps,false);}
  // String lights over the bar and low plants around the patio.
  const wirePoints:T.Vector3[]=[];for(let i=0;i<=32;i++){const x=-7+i*14/32;wirePoints.push(new T.Vector3(x,4.5-.72*Math.sin(i/32*Math.PI),-5.7));}
  const wire=new T.Line(new T.BufferGeometry().setFromPoints(wirePoints),new T.LineBasicMaterial({color:'#26332e'}));scene.add(wire);
  for(let i=0;i<17;i++){const x=-7+i*14/16;const orb=new T.Mesh(new T.SphereGeometry(.067,10,8),lamps);orb.position.set(x,4.4-.72*Math.sin(i/16*Math.PI),-5.7);scene.add(orb);}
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
    if(playing){base.set(0,2.40,2.65);focus.set(0,1.52,-1.06);camera.fov=camera.aspect<.82?78:57;}else{base.set(5.5,4.8,9.5);focus.set(-.85,1.4,-1.1);camera.fov=46;}camera.updateProjectionMatrix();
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
  let propsReady=false,surfacesReady=false;
  const assetsReady=()=>{if(dead||!propsReady||!surfacesReady)return;renderer.domElement.dataset.propsReady='true';renderer.domElement.dataset.streetReady='true';renderer.shadowMap.needsUpdate=true;safeRender(performance.now());if(!dead){options.onReady();wake();}};
  const failedAssets=()=>{if(!dead)options.onFailure();};
  const props=loadBarProps(scene,()=>{propsReady=true;assetsReady();},failedAssets);
  const surfaces=loadStreetSurfaces([{name:'terracotta',material:tile,normalScale:.55},{name:'asphalt',material:asphalt,normalScale:.8},{name:'pavement',material:pavement,normalScale:.68},{name:'plaster',material:plaster,normalScale:.3,repeat:[4,2]}],()=>{surfacesReady=true;assetsReady();},failedAssets);
  resize();spatial.sync(options.spatial);safeRender(performance.now());if(!dead)wake();
  return {update(nextPlaying,hue,nextKey,nextSpatial){playing=nextPlaying;spatial?.sync(nextSpatial);emissiveTarget.set(hue);if(nextKey!==eventKey){eventKey=nextKey;impulse=1;}if(options.reduced){accentMat.color.copy(emissiveTarget);accentMat.emissive.copy(emissiveTarget);safeRender(performance.now());}},
    dispose(){dead=true;cancelAnimationFrame(frame);observer.disconnect();document.removeEventListener('visibilitychange',visibility);renderer.domElement.removeEventListener('webglcontextlost',onLost);spatial?.dispose();props.dispose();surfaces.dispose();mirror.dispose();geometryCleanup(scene);geometryCleanup(screenScene);wire.geometry.dispose();wire.material.dispose();woodTex?.dispose();normalMap.dispose();signTex.dispose();envTarget.dispose();target.dispose();depth.dispose();renderer.dispose();renderer.domElement.remove();}
  };
}
