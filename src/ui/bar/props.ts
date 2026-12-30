import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';

const SOURCES=['chair','crate','table','stool','plant','tv','bottles','pool','cooler','counter','glass','street-cafe','street-market','street-corner','street-house','utility-pole','street-light'] as const;
type Prop=typeof SOURCES[number];
type Placement={x:number;y:number;z:number;size:[number,number,number];yaw?:number;longX?:boolean;upright?:boolean;front?:boolean;stretch?:boolean};
export function loadBarProps(scene:T.Scene,onReady:()=>void,onFailure:()=>void){
  const group=new T.Group();group.name='Licensed CC0 bar props';scene.add(group);
  const models=new Map<Prop,T.Group>(),materials=new Set<T.Material>(),textures=new Set<T.Texture>(),geometries=new Set<T.BufferGeometry>();let disposed=false;
  const loader=new GLTFLoader();
  const collect=(root:T.Object3D)=>{root.traverse(o=>{if(!(o instanceof T.Mesh))return;geometries.add(o.geometry);for(const mat of Array.isArray(o.material)?o.material:[o.material]){materials.add(mat);for(const val of Object.values(mat))if(val instanceof T.Texture)textures.add(val);}});};
  function cleanup(){textures.forEach(t=>t.dispose());materials.forEach(m=>m.dispose());geometries.forEach(g=>g.dispose());textures.clear();materials.clear();geometries.clear();}
  function place(name:Prop,p:Placement){
    const source=models.get(name)!;
    let obj:T.Object3D=source.clone(true);
    if(name==='glass'){
      obj.updateMatrixWorld(true);
      const glass=obj.getObjectByName('dinner-plate_glass')??obj.getObjectByName('glass')??(()=>{let found:T.Object3D|undefined;obj.traverse(o=>{if(!found&&o instanceof T.Mesh&&/glass/i.test(o.name))found=o;});return found;})();
      if(glass){const clone=glass.clone(true);glass.matrixWorld.decompose(clone.position,clone.quaternion,clone.scale);obj=clone;}
    }
    const normalized=new T.Group();normalized.add(obj);
    const bounds=new T.Box3().setFromObject(obj);let size=bounds.getSize(new T.Vector3());
    // Normalize unusual axis conventions while preserving authored model proportions.
    if(p.upright&&size.y<Math.max(size.x,size.z)*.55){obj.rotation.x-=Math.PI/2;obj.updateMatrixWorld(true);bounds.setFromObject(obj);size=bounds.getSize(size);}
    if(p.longX&&size.z>size.x){obj.rotation.y+=Math.PI/2;obj.updateMatrixWorld(true);bounds.setFromObject(obj);size=bounds.getSize(size);}
    if(p.front){obj.rotation.y+=Math.PI;obj.updateMatrixWorld(true);bounds.setFromObject(obj);size=bounds.getSize(size);}
    const center=bounds.getCenter(new T.Vector3());obj.position.sub(new T.Vector3(center.x,bounds.min.y,center.z));
    const scale=new T.Vector3(p.size[0]/Math.max(size.x,.001),p.size[1]/Math.max(size.y,.001),p.size[2]/Math.max(size.z,.001));
    if(p.stretch)normalized.scale.copy(scale);else normalized.scale.setScalar(Math.min(scale.x,scale.y,scale.z));
    normalized.position.set(p.x,p.y,p.z);normalized.rotation.y=p.yaw??0;normalized.name=name;
    obj.traverse(o=>{if(o instanceof T.Mesh){o.castShadow=name!=='glass'&&name!=='bottles'&&name!=='plant';o.receiveShadow=true;
      // Preserve scanned base color and bump detail, but avoid mirror-like varnish and chrome-looking plastic.
      if(name==='table'||name==='chair'){
        const finish=(material:T.Material)=>{if(!(material instanceof T.MeshStandardMaterial))return material;
          const m=material.clone();m.roughnessMap=null;m.metalnessMap=null;m.metalness=0;m.roughness=name==='table'?.72:.58;m.envMapIntensity=.72;
          if(name==='chair')m.color.multiply(new T.Color('#e2c16e'));
          materials.add(m);return m;};
        o.material=Array.isArray(o.material)?o.material.map(finish):finish(o.material);
      }
    }});group.add(normalized);
    return normalized;
  }
  const base=import.meta.env.BASE_URL+'assets/models/props/';
  Promise.allSettled(SOURCES.map(async name=>{const gltf=await loader.loadAsync(base+name+'.glb');collect(gltf.scene);if(disposed){cleanup();return;}models.set(name,gltf.scene);})).then(results=>{
    if(disposed)return;
    if(results.some(r=>r.status==='rejected')){console.error('Unable to load bar models',results.filter(r=>r.status==='rejected'));onFailure();return;}
    try{
      place('table',{x:0,y:.08,z:0,size:[3.30,1.49,3.30],stretch:true});
      for(const phi of [0,Math.PI/2,Math.PI,Math.PI*1.5])place('chair',{x:Math.sin(phi)*2.17,y:.08,z:Math.cos(phi)*2.17,size:[1.26,1.72,1.29],yaw:phi,front:true,stretch:true,upright:true});
      for(let i=0;i<4;i++)place('crate',{x:-5.25+(i%2)*.07,y:.08+i*.45,z:-3.95,size:[1.02,.45,.73],yaw:(i%2)*.12,stretch:true});
      place('pool',{x:4.72,y:.08,z:-2.94,size:[3.1,1.26,1.70],longX:true,yaw:Math.PI/2,stretch:true});
      for(const x of [-5.9,5.9])place('cooler',{x,y:.08,z:-6.65,size:[1.42,3.18,1.2],stretch:true,upright:true});
      for(const x of [-1.95,1.95])place('counter',{x,y:.08,z:-6.10,size:[3.90,1.78,1.33],longX:true,stretch:true});
      place('tv',{x:4.73,y:3.04,z:-6.74,size:[1.22,.99,.75],stretch:true});
      for(const x of [-2.8,0,2.8])place('stool',{x,y:.08,z:-4.65,size:[.86,1.12,.86],stretch:true,upright:true});
      for(const y of [1.95,2.71,3.46])for(const x of [-2.4,0,2.4])place('bottles',{x,y,z:-6.96,size:[1.35,.56,.48]});
      for(const [x,z] of [[-6,-4.5],[6,-4.5],[-6.8,2.5]])place('plant',{x,y:.08,z,size:[.94,1.56,.94],yaw:x>0?.9:0});
      for(const [x,z] of [[-1.02,-.72],[1.02,-.72]])place('glass',{x,y:1.57,z,size:[.19,.27,.19],stretch:true,upright:true});
      // Authored facades face +Z in the source GLB; a quarter-turn faces each storefront toward the bar.
      const streetYaw=Math.PI/2;
      place('street-corner',{x:-22.85,y:-.01,z:-9,size:[8.8,10.4,9.1],yaw:streetYaw,stretch:true});
      place('street-cafe',{x:-22.55,y:-.01,z:-.20,size:[8.8,7.9,8.5],yaw:streetYaw,stretch:true});
      place('street-market',{x:-22.30,y:-.01,z:8.35,size:[8.2,4.4,8.0],yaw:streetYaw,stretch:true});
      for(const [z,h] of [[-16.0,9.3],[15.05,9.7],[20.3,8.8]])place('street-house',{x:-22.0,y:-.01,z,size:[5.2,h,7.4],yaw:streetYaw,stretch:true});
      for(const z of [-16,0,16])place('utility-pole',{x:-17.30,y:-.01,z,size:[1.9,7.60,.70],stretch:true});
      for(const z of [-7.9,8.0,24])place('street-light',{x:-16.97,y:-.01,z,size:[.36,6.75,1.9],yaw:streetYaw,stretch:true});
      onReady();
    }catch(err){console.error('Bar model placement failed',err);onFailure();}
  });
  return {dispose(){disposed=true;group.removeFromParent();cleanup();models.clear();}};
}
