import * as THREE from "three";

type Solid={center:{x:number;y:number;z:number};half:{x:number;y:number;z:number}};

/** The load spreads out from a deep octagonal socket through four folded wings.
 * Keep the actual, square-cornered walking deck above the folds. Each band is
 * part of the same closed housing, including the chamfered lamp recess. */
export function createPgRelayCanopyArt(solid:Solid){
  const root=new THREE.Group();root.name="pg-relay-canopy-housing";root.position.copy(solid.center);
  const {x,y,z}=solid.half;
  const vertices:number[]=[],indices:number[]=[],colors:number[]=[];
  const add=(px:number,py:number,pz:number,color:number)=>{
    vertices.push(px,py,pz);new THREE.Color(color).toArray(colors,colors.length);
  };
  const ring=(height:number,w:number,d:number,cut:number,face:number,corner=face)=>{
    const start=vertices.length/3;
    for(const [sx,sz]of [[-1,-1],[1,-1],[1,1],[-1,1]]){
      const first=sx===sz;
      add(sx*(w-(first?0:cut)),height,sz*(d-(first?cut:0)),corner);
      add(sx*(w-(first?cut:0)),height,sz*(d-(first?0:cut)),face);
    }
    if(start===0){
      for(let i=1;i<7;i++)indices.push(0,i,i+1);
    }else for(let j=0;j<8;j++){
      const a=start-8+j,b=start-8+(j+1)%8;
      indices.push(a,a+8,b,b,a+8,b+8);
    }
  };
  // Baked colour falloff keeps the recesses legible in the deep shade of
  // the roof. These strips and the underside share one static draw.
  ring(-y,.84,.84,.46,0x31445b);
  ring(-y*.95,1.05,1.05,.53,0x3b5772);
  ring(-y*.92,1.06,1.06,.53,0x9ce5ff);
  ring(-y*.88,1.15,1.15,.57,0x8ad8f5);
  ring(-y*.83,1.16,1.16,.58,0x21334b);
  ring(-y*.71,1.26,1.26,.63,0x21334b);
  ring(-y*.63,1.27,1.27,.64,0x8598a8,0x7a8d9d);
  ring(-y*.27,x-.68,z-.61,.81,0x9aabba,0x8a9fae);
  ring(-y*.3,x-.67,z-.60,.81,0x354961);
  ring(-y*.77,x-.49,z-.42,.72,0x354961);
  ring(-y*.84,x-.48,z-.41,.72,0xd4e1df);
  ring(-y*.83,x-.27,z-.21,.66,0xc9d9dc);
  ring(-y*.78,x-.26,z-.20,.66,0x3c5877);
  ring(y*.22,x-.13,z-.08,.52,0x20344d);
  ring(y*.40,x-.08,z-.06,.46,0x20344d);
  const last=vertices.length/3,top=last+8;
  ring(y*.58,x,z,.32,0xd8e3e8);
  for(const [sx,sz]of [[-1,-1],[1,-1],[1,1],[-1,1]])add(sx*x,y,sz*z,0xc4d2df);
  for(let i=0;i<4;i++){
    const a=last+i*2,b=last+(i*2+2)%8,t=top+i,n=top+(i+1)%4;
    indices.push(a,t,a+1,a+1,t,b,b,t,n);
  }
  indices.push(top,top+2,top+1,top,top+3,top+2);
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute("position",new THREE.Float32BufferAttribute(vertices,3));
  geometry.setAttribute("color",new THREE.Float32BufferAttribute(colors,3));
  geometry.setIndex(indices);geometry.computeVertexNormals();
  const material=new THREE.MeshBasicMaterial({vertexColors:true});
  const housing=new THREE.Mesh(geometry,material);housing.name="relay-folded-housing";housing.castShadow=true;root.add(housing);
  let disposed=false;
  return {root,dispose(){if(disposed)return;disposed=true;geometry.dispose();material.dispose();root.removeFromParent();root.clear();}};
}
