import {randomBytes,randomUUID} from "node:crypto";
import type {Socket} from "socket.io";
import type {ClientToServerEvents,GameFamily,ServerToClientEvents,SocialCommand,SocialMessage,SocialReply,SocialState} from "@planetfall/shared";
import type {ProfileDatabaseConnection} from "./profile-connection.js";

type Client=Socket<ClientToServerEvents,ServerToClientEvents>;
type Place={code:string;family:GameFamily;team?:string;invite:boolean;party:boolean};
type Peer={client:Client;place:()=>Place|null;code:string;key:string};
type Invite={from:string;to:string;room:string;expires:number};
const unavailable:SocialReply={ok:false,error:"That action is unavailable. Check the code and privacy settings."};
const ok:SocialReply={ok:true};
const valid=(s:unknown):s is string=>typeof s==="string"&&/^[0-9A-F]{10}$/.test(s);
type Limit={until:number;count:number};

/** Local, single-server pilot. Private messages and invites never enter the progression ledger. */
export class PilotSocial {
 private peers=new Set<Peer>();
 private invites=new Map<string,Invite>();
 private receipts=new Map<string,{message:SocialMessage;audience:Set<string>;until:number}>();
 private limits=new Map<string,Limit>();
 private pending=0;
 private queue=Promise.resolve();
 private readonly sweep=setInterval(()=>this.prune(),15000).unref();
 constructor(private db:ProfileDatabaseConnection){}
 stop(){clearInterval(this.sweep);this.receipts.clear();this.invites.clear();this.limits.clear();}
 private connected(code:string){return [...this.peers].filter(p=>p.code===code&&p.client.connected);}
 private refresh(...codes:string[]){
  for(const p of this.peers)if(codes.includes(p.code))p.client.emit("social:refresh");
 }
 private allow(key:string,count:number,ms:number){
  const now=Date.now(),old=this.limits.get(key);
  if(old&&old.until>now)return ++old.count<=count;
  if(this.limits.size>=2000){
   for(const [k,v] of this.limits)if(v.until<=now)this.limits.delete(k);
   if(this.limits.size>=2000)return false;
  }
  this.limits.set(key,{count:1,until:now+ms});return true;
 }
 bind(client:Client,place:Peer["place"]){
  if(!client.data.accountPrincipal||typeof client.data.profileKey!=="string")return;
  const peer:Peer={client,key:client.data.profileKey,place,code:""};
  this.peers.add(peer);
  client.once("disconnect",()=>{
   this.peers.delete(peer);
   if(peer.code&&!this.connected(peer.code).length){
    for(const [key,i] of this.invites)if(i.from===peer.code||i.to===peer.code){
     this.invites.delete(key);this.refresh(i.from,i.to);
    }
    void this.notifyFriends(peer.code).catch(()=>{});
   }
  });
  client.on("social:command",(cmd,ack)=>{
   if(typeof ack!=="function")return;
   if(!cmd||typeof cmd.kind!=="string"||!this.allow(peer.key,50,10000)||this.pending>=100){
    ack({ok:false,error:"Slow down and try again shortly."});return;
   }
   // Serialize reciprocal requests, blocks and delivery across all tabs on this server.
   this.pending++;
   this.queue=this.queue.then(async()=>{
    try{if(client.connected)ack(await this.run(peer,cmd));}
    catch{ack({ok:false,error:"Friends unavailable. Try again shortly."});}
    finally{this.pending--;}
   });
  });
  client.emit("social:available");
 }
 private async notifyFriends(code:string){
  const {rows}=await this.db.query("SELECT target FROM pf_social_edge WHERE actor=$1 AND kind='friend'",[code]);
  this.refresh(...rows.map(r=>String(r.target)));
 }
 private prune(){
  const now=Date.now();
  for(const [k,i] of this.invites)if(i.expires<=now){this.invites.delete(k);this.refresh(i.from,i.to);}
  for(const [k,r] of this.receipts)if(r.until<=now)this.receipts.delete(k);
 }
 private async read(peer:Peer,register:boolean):Promise<SocialReply>{
  if(register)await this.db.query("INSERT INTO pf_social(profile_key,code) VALUES($1,$2) ON CONFLICT(profile_key) DO NOTHING",[peer.key,randomBytes(5).toString("hex").toUpperCase()]);
  const me=(await this.db.query("SELECT code,direct,presence,chat FROM pf_social WHERE profile_key=$1",[peer.key])).rows[0];
  if(!me)return ok;
  const code=String(me.code),connected=this.connected(code).length>0;
  for(const p of this.peers)if(p.key===peer.key)p.code=code;
  if(!connected&&me.presence)await this.notifyFriends(code);
  const state:SocialState={code,roomChat:!!me.chat,presence:!!me.presence,direct:!!me.direct,contacts:[]};
  const {rows}=await this.db.query(`SELECT p.code,p.presence,
   bool_or(e.kind='friend') AS friend,bool_or(e.kind='mute') AS muted,
   bool_or(e.kind='block') AS blocked,bool_or(e.kind='request' AND e.actor=$1) AS outgoing,
   bool_or(e.kind='request' AND e.target=$1) AS incoming
   FROM pf_social_edge e JOIN pf_social p ON p.code=CASE WHEN e.actor=$1 THEN e.target ELSE e.actor END
   WHERE e.actor=$1 OR (e.target=$1 AND e.kind='request')
   GROUP BY p.code,p.presence ORDER BY p.code`,[code]);
  for(const row of rows){
   const target=String(row.code);
   state.contacts.push({code:target,muted:!!row.muted,relation:row.blocked?"blocked":row.friend?"friend":row.outgoing?"outgoing":row.incoming?"incoming":"muted",
    ...(row.friend&&row.presence?{online:this.connected(target).length>0}:{}),
    invited:this.invites.has(target+code),sent:this.invites.has(code+target)});
  }
  return {ok:true,state};
 }
 private async run(peer:Peer,c:SocialCommand):Promise<SocialReply>{
  this.prune();
  if(c.kind==="read"||c.kind==="register")return this.read(peer,c.kind==="register");
  const a=peer.code;
  if(!a)return unavailable;
  if(c.kind==="preferences"){
   if(![c.presence,c.direct,c.roomChat].every(v=>typeof v==="boolean"))return unavailable;
   await this.db.query("UPDATE pf_social SET presence=$2,direct=$3,chat=$4 WHERE code=$1",[a,c.presence,c.direct,c.roomChat]);
   this.refresh(a);await this.notifyFriends(a);return ok;
  }
  if(c.kind==="send")return this.send(peer,c);
  if(c.kind==="report"){
   const r=this.receipts.get(c.id);
   if(!r||!r.audience.has(a)||r.message.from===a)return unavailable;
   await this.db.query("INSERT INTO pf_social_report(id,reporter,sender,content) VALUES($1,$2,$3,$4) ON CONFLICT DO NOTHING",[c.id,a,r.message.from,r.message.text]);
   return ok;
  }
  if(!("code" in c)||!valid(c.code)||c.code===a)return unavailable;
  const b=c.code,pair=[a,b];
  if(c.kind==="dismiss"||c.kind==="withdraw"){
   this.invites.delete(c.kind==="dismiss"?b+a:a+b);this.refresh(a,b);return ok;
  }
  if(c.kind==="invite"||c.kind==="join"){
   if(!await this.friends(a,b))return unavailable;
   if(c.kind==="invite"){
    const room=peer.place();
    if(!room?.invite||!this.connected(b).length||this.invites.has(a+b)||!this.allow("i"+a,6,60000))return unavailable;
    this.invites.set(a+b,{from:a,to:b,room:room.code,expires:Date.now()+60000});this.refresh(b,a);return ok;
   }
   const i=this.invites.get(b+a);
   const room=i&&this.connected(b).map(p=>p.place()).find(p=>p?.invite&&p.code===i.room);
   if(!room||peer.place()||!peer.client.connected)return unavailable;
   this.invites.delete(b+a);this.refresh(a,b);
   return {ok:true,join:{code:room.code,family:room.family}};
  }
  if(c.kind==="request"&&!this.allow("r"+a,12,60000))return unavailable;
  const changed=await this.db.transaction(async q=>{
   if(!(await q("SELECT code FROM pf_social WHERE code=$1",[b])).rows.length)return false;
   const del=async(kind:string)=>q("DELETE FROM pf_social_edge WHERE actor=$1 AND target=$2 AND kind=$3",[a,b,kind]);
   const add=async(kind:string)=>q("INSERT INTO pf_social_edge VALUES($1,$2,$3) ON CONFLICT DO NOTHING",[a,b,kind]);
   if(c.kind==="mute"){await add("mute");return true;}
   if(c.kind==="unmute"||c.kind==="unblock"||c.kind==="cancel"){await del(c.kind==="cancel"?"request":c.kind.slice(2));return true;}
   if(c.kind==="decline"){await q("DELETE FROM pf_social_edge WHERE actor=$2 AND target=$1 AND kind='request'",pair);return true;}
   const clear=()=>q("DELETE FROM pf_social_edge WHERE ((actor=$1 AND target=$2) OR (actor=$2 AND target=$1)) AND kind IN ('request','friend')",pair);
   if(c.kind==="block"||c.kind==="remove"){
    await clear();if(c.kind==="block")await add("block");return true;
   }
   if(c.kind!=="request"&&c.kind!=="accept")return false;
   const edges=await q("SELECT actor,kind FROM pf_social_edge WHERE (actor=$1 AND target=$2) OR (actor=$2 AND target=$1)",pair);
   if(edges.rows.some(r=>r.kind==="block"))return false;
   if(edges.rows.some(r=>r.kind==="friend"))return true;
   if(edges.rows.some(r=>r.actor===b&&r.kind==="request")){
    await clear();await q("INSERT INTO pf_social_edge VALUES($1,$2,'friend'),($2,$1,'friend')",pair);return true;
   }
   if(c.kind!=="request")return false;
   await add("request");return true;
  });
  if(!changed)return unavailable;
  if(c.kind==="block"||c.kind==="remove"){this.invites.delete(a+b);this.invites.delete(b+a);}
  this.refresh(a,b);return ok;
 }
 private async friends(a:string,b:string){
  const {rows}=await this.db.query("SELECT kind FROM pf_social_edge WHERE (actor=$1 AND target=$2) OR (actor=$2 AND target=$1)",[a,b]);
  return rows.some(r=>r.kind==="friend")&&!rows.some(r=>r.kind==="block");
 }
 private async send(peer:Peer,c:Extract<SocialCommand,{kind:"send"}>):Promise<SocialReply>{
  const a=peer.code;
  if(typeof c.text!=="string"||c.text.length>160||!c.text.trim()||/[\p{Cc}\p{Cf}]/u.test(c.text))return unavailable;
  if(!this.allow("m"+a,5,10000))return {ok:false,error:"Wait a few seconds before sending more messages."};
  const channel=c.channel;
  if(channel!=="party"&&channel!=="team"&&channel!=="direct")return unavailable;
  const direct=channel==="direct",target=c.code;
  if(direct&&(!valid(target)||target===a||!await this.friends(a,target)))return unavailable;
  const matches=(p:Peer)=>{
   if(!p.client.connected||!p.code)return false;
   if(direct)return p.code===target||p.code===a;
   const here=peer.place(),there=p.place();
   if(!here||!there||here.code!==there.code||here.family!==there.family)return false;
   return channel==="party"?here.party&&there.party:!!here.team&&here.team===there.team;
  };
  const candidates=[...this.peers].filter(matches);
  const {rows}=await this.db.query(`SELECT code FROM pf_social p WHERE code=ANY($2::text[])
   AND (CASE WHEN $3 THEN direct ELSE chat END)
   AND NOT EXISTS(SELECT 1 FROM pf_social_edge e WHERE
    (e.actor=p.code AND e.target=$1 AND e.kind IN ('mute','block')) OR
    (e.actor=$1 AND e.target=p.code AND e.kind='block'))`,[a,candidates.map(p=>p.code),direct]);
  const allowed=new Set(rows.map(r=>String(r.code)));
  // A room change while the DB call was in flight cannot widen this audience.
  const recipients=candidates.filter(p=>allowed.has(p.code)&&matches(p));
  if(!recipients.includes(peer)||!recipients.some(p=>p.code!==a))return unavailable;
  const message:SocialMessage={id:randomUUID(),from:a,channel,text:c.text.trim(),...(direct?{to:target}:{})};
  for(const p of recipients)p.client.emit("social:message",message);
  if(this.receipts.size>=256)this.receipts.delete(this.receipts.keys().next().value!);
  this.receipts.set(message.id,{message,audience:new Set(recipients.map(p=>p.code)),until:Date.now()+300000});
  return ok;
 }
}
