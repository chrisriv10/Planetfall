import type {BindingAction} from "./input-bindings";
type Point={x:number;y:number};
export class TouchState{
 private pointers=new Map<number,BindingAction|"stick"|"look">();
 private pressed=new Set<BindingAction>();
 private released=new Set<BindingAction>();
 private last:Point|null=null;
 private dx=0;private dy=0;
 x=0;y=0;
 start(id:number,role:BindingAction|"stick"|"look",point:Point){
  if(this.pointers.has(id)||[...this.pointers.values()].includes(role))return false;
  this.pointers.set(id,role);
  if(role==="look")this.last=point;
  else if(role!=="stick")this.pressed.add(role);
  return true;
 }
 move(id:number,point:Point,stick:{x:number;y:number;radius:number}){
  const role=this.pointers.get(id);
  if(role==="look"&&this.last){
   this.dx+=point.x-this.last.x;this.dy+=point.y-this.last.y;this.last=point;
  }else if(role==="stick"){
   const x=point.x-stick.x,y=point.y-stick.y,len=Math.hypot(x,y),radius=Math.max(1,stick.radius);
   const scale=Math.min(1,Math.max(0,(len/radius-.12)/.88))/Math.max(.001,len);
   this.x=x*scale;this.y=y*scale;
  }
 }
 end(id:number,cancel=false){
  const role=this.pointers.get(id);this.pointers.delete(id);
  if(role==="stick")this.x=this.y=0;
  else if(role==="look"){this.last=null;if(cancel)this.dx=this.dy=0;}
  else if(role){if(cancel)this.pressed.delete(role);this.released.add(role);}
  return role;
 }
 reset(){
  this.pointers.clear();this.pressed.clear();this.released.clear();this.last=null;
  this.x=this.y=this.dx=this.dy=0;
 }
 sample(){
  const held=new Set<BindingAction>();
  for(const action of this.pointers.values())if(action!=="look"&&action!=="stick")held.add(action);
  const frame={x:this.x,y:this.y,dx:this.dx,dy:this.dy,held,pressed:this.pressed,released:this.released};
  this.dx=this.dy=0;this.pressed=new Set();this.released=new Set();return frame;
 }
}
