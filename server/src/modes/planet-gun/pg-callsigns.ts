const callsigns=[
 "Mica","Bramble","Quasar","Juno","Skipper","Glowworm","Lynx","Tango",
 "Orbit","Gasket","Mochi","Kestrel","Nimbus","Rigel","Dipper","Halley",
 "Delta","Vega","Marble","Pogo","Sparrow","Thistle","Comet","Solstice",
];
/** Rotate the roster per room. Existing pilots retain their callsign on a round reset. */
export function pgNextCallsign(code:string,players:Iterable<{name:string}>):string {
 const used=new Set(Array.from(players,p=>p.name.trim().toLowerCase()));
 let offset=0;
 for(const ch of code)offset=(offset*31+ch.charCodeAt(0))%callsigns.length;
 for(let i=0;i<callsigns.length;i++){
  const candidate=callsigns[(offset+i)%callsigns.length];
  if(!used.has(candidate.toLowerCase()))return candidate;
 }
 throw new Error("PlanetGun roster exceeds callsign pool");
}
