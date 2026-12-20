import {rect,piece,type Spec,type Rect} from "../interior-kit.js";
import {PG_BALANCE} from "./balance.js";
import type {PgSolid} from "./types.js";
const rooms: Record<string,Spec[]> = {
  'pg-habitat':[['table',-30.5,-16.55],['seat',-31.15,-14.72,2],['seat',-28.4,-16.4,-1],['planter',-27.8,-18.5],
    ['dining',-19.6,-7.45,1],['stool',-21,-7.45],['stool',-18.15,-7.45]],
  'pg-workshop':[['workbench',27.7,25.65,2],['cart',29.96,25.6,1],['lab',26.45,5.2]],
  'pg-service':[['locker',-5,22.2]],
  'pg-utility':[['workbench',-25.7,6.55,1],['cart',-25.7,9.25,1]],
};
const pgRooms:Record<string,Rect>={
  'pg-habitat':rect(-25,-11,20,20),'pg-workshop':rect(27,15,16,24),
  'pg-service':rect(-2,24.5,10,9),'pg-utility':rect(-19,10,15,12),
};

export function buildStationRooms(shell:readonly PgSolid[]){
  return Object.entries(rooms).map(([id,plans])=>({
    id,bounds:pgRooms[id],y:0,levels:1,radius:PG_BALANCE.radius,stairs:[],items:plans.map(piece),
    walls:shell.filter(b=>b.center.y+b.half.y>.05&&b.center.y-b.half.y<PG_BALANCE.height)
      .map(b=>rect(b.center.x,b.center.z,b.half.x*2,b.half.z*2)),
  }));
}
