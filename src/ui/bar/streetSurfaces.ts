import * as T from 'three';

export type StreetSurface='asphalt'|'pavement'|'terracotta'|'plaster';
type SurfaceTarget={name:StreetSurface;material:T.MeshStandardMaterial;repeat?:[number,number];normalScale:number};
/** PBR maps vendored from Poly Haven; no remote runtime asset dependency. */
export function loadStreetSurfaces(targets:SurfaceTarget[],onReady:()=>void,onFailure:()=>void){
  const loader=new T.TextureLoader(),textures=new Set<T.Texture>();let disposed=false;
  const base=import.meta.env.BASE_URL+'assets/textures/street/';
  async function load(target:SurfaceTarget,channel:'diff'|'nor_gl'|'rough'){
    const tex=await loader.loadAsync(base+target.name+'-'+channel+'.jpg');
    if(disposed){tex.dispose();return null;}
    textures.add(tex);tex.wrapS=tex.wrapT=T.RepeatWrapping;
    tex.colorSpace=channel==='diff'?T.SRGBColorSpace:T.NoColorSpace;
    tex.anisotropy=4;if(target.repeat)tex.repeat.set(...target.repeat);return tex;
  }
  Promise.all(targets.map(async target=>{
    const [map,normal,rough]=await Promise.all([load(target,'diff'),load(target,'nor_gl'),load(target,'rough')]);
    if(disposed)return;
    const m=target.material;m.map=map;m.normalMap=normal;m.roughnessMap=rough;m.normalScale.setScalar(target.normalScale);m.needsUpdate=true;
  })).then(()=>{if(!disposed)onReady();}).catch(err=>{if(!disposed){console.error('Street texture loading failed',err);onFailure();}});
  return {dispose(){disposed=true;textures.forEach(t=>t.dispose());textures.clear();}};
}

/** World-scaled UVs avoid stretching asphalt and paving across a long street. */
export function surfacePlane(scene:T.Object3D,material:T.Material,x:number,y:number,z:number,w:number,d:number,textureMeters:number){
  const g=new T.PlaneGeometry(w,d),uv=g.attributes.uv;
  for(let i=0;i<uv.count;i++){uv.setXY(i,(uv.getX(i)*w+x-w/2)/textureMeters,(uv.getY(i)*d-z-d/2)/textureMeters);}
  uv.needsUpdate=true;
  const mesh=new T.Mesh(g,material);mesh.rotation.x=-Math.PI/2;mesh.position.set(x,y,z);mesh.receiveShadow=true;scene.add(mesh);return mesh;
}
