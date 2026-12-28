import * as THREE from "three";
/** Unit-size shutter assembly fits the exact authoritative active panel bounds. */
export function createPgQuarantineShutter(box:THREE.BufferGeometry,frame:THREE.Material,slat:THREE.Material,accent:THREE.Material){
 const root=new THREE.Group();root.name="quarantine-shutter";
 const add=(x:number,y:number,z:number,w:number,h:number,d:number,material:THREE.Material)=>{const m=new THREE.Mesh(box,material);m.position.set(x,y,z);m.scale.set(w,h,d);root.add(m);};
 for(const x of [-.46,.46])add(x,0,0,.08,1,1,frame);
 add(0,.46,0,.84,.08,1,frame);add(0,-.48,0,.84,.04,1,frame);
 for(let i=0;i<12;i++)add(0,-.425+i*.073,0,.84,.068,.72,slat);
 // Lock housing and twin status lamps appear on both approach sides.
 for(const z of [-.42,.42]){add(0,0,z,.12,.11,.16,frame);add(0,0,z*1.2,.045,.025,.025,accent);}
 return root;
}
