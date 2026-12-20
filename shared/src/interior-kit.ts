export const footprint = {
  desk:[4.8,1.65], sofa:[3.4,1.32], seat:[1.45,1.32], table:[1.7,.92],
  planter:[1,1], bed:[2.1,3.1], dining:[2.2,1.25], stool:[.85,.85],
  press:[3.9,2.6], workbench:[3,1.4], cart:[1.5,.98], kiosk:[4.8,2.4],
  rack:[2.6,1.1], hydro:[4,1.8], lab:[3,1.5], locker:[2.4,.95],
} as const;
export type Piece = keyof typeof footprint;
export type Spec = [Piece,number,number,number?]; // x, z, clockwise quarter turns around Y
export type Rect = { x:number; z:number; w:number; d:number };
export type Furniture = Rect & {kind: Piece; turn:number};
export const rect = (x:number,z:number,w:number,d:number) => ({x,z,w,d});
export const touches = (a:Rect,b:Rect,gap=0) =>
  Math.abs(a.x-b.x)<(a.w+b.w)/2+gap && Math.abs(a.z-b.z)<(a.d+b.d)/2+gap;
export function blocks(a:Rect,x:number,z:number,r:number) {
  return Math.max(0, Math.abs(x-a.x)-a.w/2)**2 + Math.max(0,Math.abs(z-a.z)-a.d/2)**2 < r*r;
}
export function piece([kind,x,z,turn=0]:Spec):Furniture {
  const [w,d]=footprint[kind];
  return {...rect(x,z,turn%2?d:w,turn%2?w:d),kind,turn};
}


/** Local X and Z are rotated exactly as the installed mesh. Keep the air above
 * seats and worktops open, including the gap beside a machine's housing. */
export function furnitureHulls(p:Furniture, floorY:number) {
  const [w,d]=footprint[p.kind];
  const hull=(low:number,high:number,x=0,z=0,width:number=w,depth:number=d)=>{
    const a=p.turn*Math.PI/2, c=Math.round(Math.cos(a)),s=Math.round(Math.sin(a));
    return {position:{x:p.x+c*x+s*z,y:floorY+(low+high)/2,z:p.z+c*z-s*x},
      size:{x:s?depth:width,y:high-low,z:s?width:depth}};
  };
  switch(p.kind){
    case "desk":return [hull(0,1.04),hull(1.04,1.38,-.6,.26,3.6,1.13)];
    case "seat":case "sofa":return [hull(0,.615),hull(.615,1.39,0,-.43,w,.46),
      ...[-1,1].map(side=>hull(.615,.99,side*(w/2-.12),0,.24,1.22))];
    case "bed":return [hull(0,.68),hull(.68,1.30,0,-1.42,w,.26)];
    case "table":return [hull(0,.57)];
    case "dining":return [hull(0,1.02)];
    case "planter":return [hull(0,.81)];
    case "stool":return [hull(0,.65)];
    case "press":return [hull(0,1.25),hull(1.25,2.57,0,0,3.13,2.08)];
    case "workbench":return [hull(0,1.25),hull(1.25,2,0,-.52,2.9,.26)];
    case "lab":return [hull(0,1.25),hull(1.25,2.58,-.42,-.08,1.71,.84)];
    case "cart":return [hull(0,1.18),hull(1.18,1.78,-.63,0,.17,.88)];
    case "kiosk":return [hull(0,1.28),hull(1.28,2.46,0,0,3.65,1.3)];
    case "rack":return [hull(0,2.47)];
    case "hydro":return [hull(0,1.14)];
    case "locker":return [hull(0,2.65)];
  }
}
