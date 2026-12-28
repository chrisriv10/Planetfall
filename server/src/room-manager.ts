import {PlanetGunRoom} from "./modes/planet-gun/pg-room.js";
import { randomBytes } from "node:crypto";
import type { Server, Socket } from "socket.io";
import { BALANCE, type BrJoinResult, type ClientToServerEvents, type GameFamily, type JoinResult, type ServerToClientEvents } from "@planetfall/shared";
import { GameRoom } from "./game-room.js";
import { BattleRoyaleRoom } from "./modes/battle-royale/br-room.js";
import {PlanetRunRoom} from "./modes/planet-run/pr-room.js";
import {PlayerProfiles} from "./player-profiles.js";
import {GlobalLeaderboard} from "./global-leaderboard.js";
import {PlayerPresence} from "./player-presence.js";
import {PublicMatchmaking} from "./public-matchmaking.js";
import type {ShopResult} from "./cosmetic-shop.js";

type GameSocket = Socket<ClientToServerEvents, ServerToClientEvents>;
type GameServer = Server<ClientToServerEvents, ServerToClientEvents>;
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export class RoomManager {
  localSocial?:import("./pilot-social.js").PilotSocial;
  rooms = new Map<string, GameRoom | BattleRoyaleRoom | PlanetRunRoom | PlanetGunRoom>();
  private timer: NodeJS.Timeout | null = null;
  private lastTick = Date.now();
  private readonly leaderboard:GlobalLeaderboard;
  private readonly presence:PlayerPresence;
  private readonly publicMatches:PublicMatchmaking;

  constructor(private io: GameServer,private profiles=new PlayerProfiles(),private readonly allowPrReview=process.env.NODE_ENV!=="production"&&process.env.PLANETFALL_PR_REVIEW==="1",private readonly offline=false) {
    this.leaderboard=new GlobalLeaderboard(profiles);
    this.presence=new PlayerPresence(io);
    this.publicMatches=new PublicMatchmaking(io,{
      create:()=>{const room=this.trackRoom(new GameRoom(this.makeCode(),this.io));this.rooms.set(room.code,room);return room;},
      exists:room=>this.rooms.get(room.code)===room,
      current:socket=>Boolean(this.current(socket)),leave:socket=>this.leaveMembership(socket),
      attach:(socket,room,result)=>this.attachProfile(socket,room,result),
    });
    this.profiles.onChange=(key,profile)=>{for(const socket of this.io.sockets.sockets.values())if(socket.data.profileKey===key)socket.emit("profile:state",profile);};
    this.profiles.onSaveFailure=(key)=>{for(const socket of this.io.sockets.sockets.values())if(socket.data.profileKey===key)socket.emit("server:error",{message:"Couldn't confirm your save. Retrying…"});};
    this.profiles.onGuestClaimed=key=>this.endGuestAccess(key);
    this.profiles.onCareerSettled=(key,family,settlementId)=>{for(const socket of this.io.sockets.sockets.values())if(socket.data.profileKey===key)socket.emit("career:settled",{family,settlementId});};
  }

  start(): void {
    if (this.timer) return;
    this.lastTick = Date.now();
    this.timer = setInterval(() => {
      const now = Date.now();
      const dt = Math.min(0.1, (now - this.lastTick) / 1000);
      this.lastTick = now;
      for (const [code, room] of this.rooms) {
        room.update(dt, now);
        if (room.isEmpty()) {
          room.dispose();
          this.rooms.delete(code);
        }
      }
      this.profiles.retry(now);
      this.publicMatches.tick(now);
    }, 1000 / BALANCE.serverRate);
  }

  stop(): void {
    this.localSocial?.stop();
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    for (const room of this.rooms.values()){this.profiles.capture(room.players.values());room.dispose();}
    this.rooms.clear();
    this.presence.stop();
    this.publicMatches.stop();
  }

  async prepareProfile(socket:GameSocket):Promise<void> {
    if(typeof socket.data.profileKey==="string"){
      if(!await this.profiles.refresh(socket.data.profileKey))throw new Error("Account profile unavailable");
    }else if(socket.handshake.auth?.profile===true){
      const identity=await this.profiles.connectGuest(socket.handshake.auth.profileToken);
      socket.data.profileKey=identity.key;
      socket.data.profileToken=identity.token;
    }
  }

  bind(socket: GameSocket): void {
    if(typeof socket.data.profileKey==="string"){
      socket.emit("profile:ready",{token:socket.data.profileToken,profile:this.profiles.view(socket.data.profileKey)});
    }else if(socket.handshake.auth?.profile===true){
      try{const profile=this.profiles.open(socket.handshake.auth.profileToken);socket.data.profileKey=profile.key;socket.emit("profile:ready",{token:profile.token,profile:this.profiles.view(profile.key)});}
      catch(error){console.error("Cannot open persistent player profile.",error);socket.emit("server:error",{message:"Couldn't load your profile. Reconnect and try again."});socket.disconnect(true);return;}
    }
    const profileKey=typeof socket.data.profileKey==="string"?socket.data.profileKey:undefined;
    if (!this.offline) {
      if(profileKey)this.presence.bind(socket,profileKey);
      this.localSocial?.bind(socket,()=>{
        const current=this.current(socket);
        if(!current)return null;
        const {room,playerId}=current,p=room.players.get(playerId);
        if(!p?.connected||this.profiles.boundKey(p)!==socket.data.profileKey)return null;
        const party=!(room instanceof GameRoom&&room.matchmaking);
        const team="teamId" in p?p.teamId:"team" in p?p.team:undefined;
        return {code:room.code,family:room instanceof GameRoom?"planetfall":room.family,
          party,invite:party&&room.phase==="lobby",team:typeof team==="string"?team:undefined};
      });
      this.publicMatches.bind(socket);
      socket.on("leaderboard:read",ack=>{
        if(typeof ack!=="function")return;
        void this.leaderboard.read(profileKey).then(
          data=>ack({ok:true,data}),
          ()=>ack({ok:false,error:"The leaderboard is temporarily unavailable. Try again."}),
        );
      });
      socket.on("leaderboard:visibility",(name,ack)=>{
        if(typeof ack==="function")void this.leaderboard.setVisibility(profileKey,name,!socket.data.accountPrincipal).then(ack);
      });
    }
    socket.on("room:leave", (payload, ack) => {
      const code = String(payload?.code ?? "").trim().toUpperCase();
      const current = this.current(socket);
      const reply = (result: import("@planetfall/shared").LeaveRoomResult) => { if (typeof ack === "function") ack(result); };
      if (!/^[A-Z2-9]{6}$/.test(code)) return reply({ ok: false, error: "Enter the six-character room code." });
      if (current && current.room.code !== code) return reply({ ok: false, error: "That is not your current room." });
      this.leaveMembership(socket);
      reply({ ok: true });
    });
    socket.on("room:create", (payload, ack) => {
      if (this.current(socket)) return this.reply(ack, { ok: false, error: "Already in a room." });
      const code = this.makeCode();
      const room = this.trackRoom(new GameRoom(code, this.io));
      this.rooms.set(code, room);
      const result = room.join(socket, payload?.name, payload?.sessionToken);
      if (!result.ok) {
        room.dispose();
        this.rooms.delete(code);
      }
      this.reply(ack, this.attachProfile(socket,room,result));
    });
    socket.on("room:solo", (payload, ack) => {
      if (this.current(socket)) return this.reply(ack, { ok: false, error: "Already in a room." });
      const code = this.makeCode();
      const room = this.trackRoom(new GameRoom(code, this.io));
      this.rooms.set(code, room);
      const result = room.join(socket, payload?.name);
      if (!result.ok) {
        room.dispose();
        this.rooms.delete(code);
        return this.reply(ack, result);
      }
      room.prepareSolo(result.playerId, 3);
      this.reply(ack, this.attachProfile(socket,room,{ ...result, room: room.view() }));
    });
    socket.on("room:join", (payload, ack) => {
      if (this.current(socket)) return this.reply(ack, { ok: false, error: "Already in a room." });
      const code = String(payload?.code ?? "").trim().toUpperCase();
      const room = this.rooms.get(code);
      if (!room) return this.reply(ack, { ok: false, error: "Room not found. It may have expired." });
      if (room instanceof PlanetGunRoom) return this.reply(ack, {ok:false,error:"That code belongs to PlanetGun."});
      if (room instanceof PlanetRunRoom) return this.reply(ack, { ok: false, error: "That code belongs to a PlanetRun room." });
      if (room instanceof BattleRoyaleRoom) return this.reply(ack, { ok: false, error: "That code belongs to PlanetRoyale." });
      if(room.matchmaking&&![...room.players.values()].some(player=>!player.connected&&typeof payload?.sessionToken==="string"&&player.sessionToken===payload.sessionToken))
        return this.reply(ack,{ok:false,error:"Use Quick Match to join a public lobby."});
      this.reply(ack, this.attachProfile(socket,room,this.joinRoom(socket,room,payload?.name,payload?.sessionToken)));
    });
    socket.on("room:ready", (payload) => { const c = this.currentClassic(socket); if (c) c.room.setReady(c.playerId, payload?.ready); });
    socket.on("room:bot:add", () => { const c = this.currentClassic(socket); if (c&&!c.room.matchmaking) c.room.addBot(c.playerId); });
    socket.on("room:bot:remove", (payload) => { const c = this.currentClassic(socket); if (c) c.room.removeBot(c.playerId, String(payload?.botId ?? "")); });
    socket.on("room:mode", (payload) => { const c = this.currentClassic(socket); if (c) c.room.setMode(c.playerId, payload?.mode); });
    socket.on("room:bot:difficulty", (payload) => { const c = this.currentClassic(socket); if (c) c.room.setBotDifficulty(c.playerId, payload?.difficulty); });
    socket.on("match:start", () => { const c = this.currentClassic(socket); if (c) c.room.start(c.playerId); });
    socket.on("player:input", (input) => { const c = this.currentClassic(socket); if (c) c.room.setInput(c.playerId, input); });
    socket.on("player:interact", (payload) => { const c = this.currentClassic(socket); if (c) c.room.interact(c.playerId, payload); });
    socket.on("cannon:fire", (payload) => { const c = this.currentClassic(socket); if (c) c.room.fire(c.playerId, payload?.weapon, payload?.direction); });
    socket.on("repair:buy", () => { const c = this.currentClassic(socket); if (c) c.room.repair(c.playerId); });
    socket.on("player:emote", (payload) => { const c = this.currentClassic(socket); if (c) c.room.playEmote(c.playerId, payload?.emote, payload?.direction); });
    socket.on("shop:buy", (payload, ack) => {
      const c = this.currentClassic(socket);
      if (typeof ack === "function") this.shop(socket,c,"planetfall","buy",payload?.itemId,ack);
    });
    socket.on("shop:equip", (payload, ack) => {
      const c = this.currentClassic(socket);
      if (typeof ack === "function") this.shop(socket,c,"planetfall","equip",payload?.itemId,ack);
    });
    socket.on("match:rematch", () => { const c = this.currentClassic(socket); if (c) c.room.voteRematch(c.playerId); });

    socket.on("br:room:create", (payload, ack) => {
      if (this.current(socket)) return this.replyBr(ack, { ok: false, error: "Already in a room." });
      const code = this.makeCode(); const room = this.trackRoom(new BattleRoyaleRoom(code, this.io)); this.rooms.set(code, room);
      const result = room.join(socket, payload?.name, payload?.sessionToken);
      if (!result.ok) { room.dispose(); this.rooms.delete(code); }
      this.replyBr(ack, this.attachProfile(socket,room,result));
    });
    socket.on("br:room:join", (payload, ack) => {
      if (this.current(socket)) return this.replyBr(ack, { ok: false, error: "Already in a room." });
      const code = String(payload?.code ?? "").trim().toUpperCase(); const room = this.rooms.get(code);
      if (!room) return this.replyBr(ack, { ok: false, error: "Room not found. It may have expired." });
      if (room instanceof PlanetGunRoom) return this.replyBr(ack, {ok:false,error:"That code belongs to PlanetGun."});
      if (room instanceof PlanetRunRoom) return this.replyBr(ack, { ok: false, error: "That code belongs to a PlanetRun room." });
      if (!(room instanceof BattleRoyaleRoom)) return this.replyBr(ack, { ok: false, error: "That code belongs to Planetfall Classic." });
      this.replyBr(ack, this.attachProfile(socket,room,this.joinRoom(socket,room,payload?.name,payload?.sessionToken)));
    });
    socket.on("br:room:ready", (payload) => { const c = this.currentBr(socket); if (c) c.room.setReady(c.playerId, payload?.ready); });
    socket.on("br:room:configure", (payload) => {
      const c = this.currentBr(socket);
      if (c) c.room.configure(c.playerId, this.offline ? { ...payload, teamMode: "solo", fillBots: true } : payload ?? {});
    });
    socket.on("br:match:start", () => { const c = this.currentBr(socket); if (c) c.room.start(c.playerId); });
    socket.on("br:match:quick-start", (payload) => {
      const c = this.currentBr(socket); if (!c || c.room.hostId !== c.playerId || c.room.phase !== "lobby") return;
      // Solo quick play is one authoritative transaction. This prevents a
      // delayed configure/ready packet from starting the old small-room setup.
      const targetPlayers=[10,20,40].includes(Number(payload?.targetPlayers))?payload!.targetPlayers:40;
      const botDifficulty=["easy","normal","hard"].includes(String(payload?.botDifficulty))?payload!.botDifficulty:"normal";
      c.room.configure(c.playerId, { teamMode: "solo", targetPlayers, fillBots: true, botDifficulty });
      c.room.setReady(c.playerId, true);
      c.room.start(c.playerId);
    });
    socket.on("br:player:input", (payload) => { const c = this.currentBr(socket); if (c) c.room.setInput(c.playerId, payload); });
    socket.on("br:player:jump", () => { const c = this.currentBr(socket); if (c) c.room.jumpFromShip(c.playerId); });
    socket.on("br:player:deploy", () => { const c = this.currentBr(socket); if (c) c.room.deployChute(c.playerId); });
    socket.on("br:vehicle:toggle",()=>{const c=this.currentBr(socket);if(c)c.room.toggleVehicle(c.playerId);});
    socket.on("br:inventory:select", (payload) => { const c = this.currentBr(socket); if (c) c.room.selectSlot(c.playerId, payload?.slot); });
    socket.on("br:inventory:pickup", (payload, ack) => {
      const c = this.currentBr(socket);
      const accepted = Boolean(c?.room.pickup(c.playerId, String(payload?.lootId ?? ""), payload?.replaceSlot));
      if (typeof ack === "function") ack(accepted
        ? { ok: true }
        : { ok: false, error: c ? "That item is no longer available." : "You're not in a PlanetRoyale room." });
    });
    socket.on("br:inventory:drop", (payload) => { const c = this.currentBr(socket); if (c) c.room.drop(c.playerId, payload?.slot); });
    socket.on("br:crate:open", (payload) => { const c = this.currentBr(socket); if (c) c.room.openCrate(c.playerId, String(payload?.crateId ?? "")); });
    socket.on("br:weapon:fire", (payload) => { const c = this.currentBr(socket); if (c) c.room.fire(c.playerId, payload?.origin, payload?.direction, payload?.clientTime); });
    socket.on("br:weapon:reload", () => { const c = this.currentBr(socket); if (c) c.room.reload(c.playerId); });
    socket.on("br:item:use", () => { const c = this.currentBr(socket); if (c) c.room.useItem(c.playerId); });
    socket.on("br:revive", (payload) => { const c = this.currentBr(socket); if (c) c.room.setRevive(c.playerId, String(payload?.targetId ?? ""), Boolean(payload?.active)); });
    socket.on("br:spectate:cycle", (payload) => { const c = this.currentBr(socket); if (c) c.room.cycleSpectator(c.playerId, payload?.direction); });
    socket.on("br:ping", (payload) => { const c = this.currentBr(socket); if (c) c.room.ping(c.playerId, payload?.type, payload?.position, payload?.itemId); });
    socket.on("br:emote", (payload) => { const c = this.currentBr(socket); if (c) c.room.playEmote(c.playerId, payload?.emote, payload?.direction); });
    socket.on("br:match:return", () => { const c = this.currentBr(socket); if (c) c.room.returnToLobby(c.playerId); });
    socket.on("br:shop:buy",(p,ack)=>{if(typeof ack==="function")this.shop(socket,this.currentBr(socket),"battle-royale","buy",p?.itemId,ack);});
    socket.on("br:shop:equip",(p,ack)=>{if(typeof ack==="function")this.shop(socket,this.currentBr(socket),"battle-royale","equip",p?.itemId,ack);});
    socket.on("pr:room:create", (payload,ack) => {
      if(typeof ack!=="function")return;
      if(this.current(socket))return ack({ok:false,error:"Already in a room."});
      const code=this.makeCode(),room=this.trackRoom(new PlanetRunRoom(code,this.io));this.rooms.set(code,room);
      const result=room.join(socket,payload?.name,payload?.sessionToken);
      if(!result.ok){room.dispose();this.rooms.delete(code);}
      if(typeof ack==="function")ack(this.attachProfile(socket,room,result));
    });
    socket.on("pr:room:join",(payload,ack)=>{
      if(typeof ack!=="function")return;
      if(this.current(socket))return ack({ok:false,error:"Already in a room."});
      const room=this.rooms.get(String(payload?.code??"").trim().toUpperCase());
      if(!room)return ack({ok:false,error:"Room not found. It may have expired."});
      if(!(room instanceof PlanetRunRoom))return ack({ok:false,error:room instanceof BattleRoyaleRoom?"That code belongs to PlanetRoyale.":"That code belongs to another mode."});
      ack(this.attachProfile(socket,room,this.joinRoom(socket,room,payload?.name,payload?.sessionToken)));
    });
    socket.on("pr:room:ready",p=>{const c=this.currentPr(socket);c?.room.setReady(c.playerId,p?.ready);});
    socket.on("pr:room:configure", p => {
      const c = this.currentPr(socket);
      c?.room.configure(c.playerId, this.offline ? { ...p, fillBots: true } : p ?? {});
    });
    socket.on("pr:match:start",()=>{const c=this.currentPr(socket);c?.room.start(c.playerId);});
    socket.on("pr:match:quick-start",()=>{const c=this.currentPr(socket);if(c&&c.room.hostId===c.playerId){c.room.configure(c.playerId,{fillBots:true});c.room.setReady(c.playerId,true);c.room.start(c.playerId);}});
    socket.on("pr:match:return",()=>{const c=this.currentPr(socket);c?.room.returnToLobby(c.playerId);});
    socket.on("pr:player:input",p=>{const c=this.currentPr(socket);c?.room.setInput(c.playerId,p);});
    socket.on("pr:dev:start",p=>{
      if(!this.allowPrReview)return;
      const c=this.currentPr(socket);if(c)c.room.startReview(c.playerId,p?.roundId,p?.seed,p?.players);
    });
    socket.on("pr:emote",p=>{const c=this.currentPr(socket);if(c)c.room.playEmote(c.playerId,p?.emote);});
    socket.on("pr:tiles:sync",()=>{const c=this.currentPr(socket);c?.room.syncTiles(c.playerId);});
    socket.on("pr:shop:buy",(p,ack)=>{if(typeof ack==="function")this.shop(socket,this.currentPr(socket),"planet-run","buy",p?.itemId,ack);});
    socket.on("pr:shop:equip",(p,ack)=>{if(typeof ack==="function")this.shop(socket,this.currentPr(socket),"planet-run","equip",p?.itemId,ack);});
    socket.on("pg:clock",ack=>{if(typeof ack==="function")ack(Date.now());});
    socket.on("pg:room:create",(payload,ack)=>{
      if(typeof ack!=="function")return;
      if(this.current(socket))return ack({ok:false,error:"Already in a room."});
      const code=this.makeCode(),room=this.trackRoom(new PlanetGunRoom(code,this.io));this.rooms.set(code,room);
      const result=room.join(socket,payload?.name,payload?.sessionToken);
      if(!result.ok){room.dispose();this.rooms.delete(code);}
      ack(this.attachProfile(socket,room,result));
    });
    socket.on("pg:room:join",(payload,ack)=>{
      if(typeof ack!=="function")return;
      if(this.current(socket))return ack({ok:false,error:"Already in a room."});
      const room=this.rooms.get(String(payload?.code??"").trim().toUpperCase());
      if(!(room instanceof PlanetGunRoom))return ack({ok:false,error:room?"That code belongs to another game family.":"Room not found."});
      ack(this.attachProfile(socket,room,this.joinRoom(socket,room,payload?.name,payload?.sessionToken)));
    });
    socket.on("pg:room:ready",p=>{const c=this.currentPg(socket);c?.room.setReady(c.playerId,p?.ready);});
    socket.on("pg:room:side",(p,ack)=>{const c=this.currentPg(socket),result=c?c.room.setSide(c.playerId,p):{ok:false,error:"Not in PlanetGun."};if(typeof ack==="function")ack(result);});
    socket.on("pg:room:configure", p => {
      const c = this.currentPg(socket);
      c?.room.configure(c.playerId, this.offline ? { ...p, fillBots: true } : p ?? {});
    });
    socket.on("pg:loadout",p=>{const c=this.currentPg(socket);c?.room.setLoadout(c.playerId,p);});
    socket.on("pg:mode:action",(p,ack)=>{const c=this.currentPg(socket),result=c?c.room.modeAction(c.playerId,p):{ok:false,error:"Not in PlanetGun."};if(typeof ack==="function")ack(result);});
    socket.on("pg:match:start",()=>{const c=this.currentPg(socket);c?.room.start(c.playerId);});
    socket.on("pg:match:quick-start",()=>{const c=this.currentPg(socket);if(c&&c.room.hostId===c.playerId){c.room.configure(c.playerId,{fillBots:true});c.room.setReady(c.playerId,true);c.room.start(c.playerId);}});
    socket.on("pg:match:return",()=>{const c=this.currentPg(socket);c?.room.returnToLobby(c.playerId);});
    socket.on("pg:player:input",p=>{const c=this.currentPg(socket);c?.room.setInput(c.playerId,p);});
    socket.on("pg:weapon:fire",p=>{const c=this.currentPg(socket);c?.room.fire(c.playerId,p);});
    socket.on("pg:weapon:reload",()=>{const c=this.currentPg(socket);c?.room.reload(c.playerId);});
    socket.on("pg:weapon:switch",p=>{const c=this.currentPg(socket);c?.room.switchWeapon(c.playerId,p?.slot);});
    socket.on("pg:shop:buy",(p,ack)=>{if(typeof ack==="function")this.shop(socket,this.currentPg(socket),"planet-gun","buy",p?.itemId,ack);});
    socket.on("pg:shop:equip",(p,ack)=>{if(typeof ack==="function")this.shop(socket,this.currentPg(socket),"planet-gun","equip",p?.itemId,ack);});
    socket.on("disconnect", () => { if(this.publicMatches.disconnect(socket))return;const c = this.current(socket); if (c) c.room.disconnect(c.playerId); });
  }

  private shop(socket:GameSocket,current:ReturnType<RoomManager["current"]>,family:GameFamily,action:"buy"|"equip",item:unknown,ack:(result:ShopResult)=>void):void {
    const key = socket.data.profileKey;
    if (this.offline && typeof key === "string") {
      const phase = () => {
        if (!socket.connected) return "";
        if (!current) return socket.data.roomCode ? "" : "lobby";
        return socket.data.roomCode === current.room.code && socket.data.playerId === current.playerId ? current.room.phase : "";
      };
      void this.profiles.shop(key, true, action, item, family, phase).then(result => {
        if (result.ok && phase()) current?.room.emitRoom();
        ack(result);
      }, () => ack({ ok: false, error: "Couldn't save your Shop change. Try again." }));
      return;
    }
    if(!current){ack({ok:false,error:"Not in a room."});return;}
    const {room,playerId}=current;
    if(!this.profiles.usesDatabase||typeof key!=="string"){
      const result=action==="buy"?room.buyShopItem(playerId,String(item??"")):room.equipShopItem(playerId,String(item??""));
      ack(result.ok?{ok:true}:{ok:false,error:result.error??"Shop request failed."});
      return;
    }
    const phase=()=>socket.connected&&socket.data.roomCode===room.code&&socket.data.playerId===playerId?room.phase:"";
    void this.profiles.shop(key,!socket.data.accountPrincipal,action,item,family,phase).then(result=>{
      if(phase())room.emitRoom();
      ack(result);
    },()=>ack({ok:false,error:"Couldn't confirm your Shop change. Try again."}));
  }

  endIdentity(socket:GameSocket,reason:Parameters<ServerToClientEvents["account:ended"]>[0]):void {
    this.leaveMembership(socket);
    socket.emit("account:ended",reason);
    socket.disconnect(true);
  }
  endGuestAccess(key:string):void {
    for(const socket of this.io.sockets.sockets.values()){
      if(socket.data.profileKey===key&&!socket.data.accountPrincipal)this.endIdentity(socket,"linked");
    }
  }

  private leaveMembership(socket:GameSocket):void {
    this.publicMatches.release(socket);
    const current=this.current(socket);
    if(socket.data.roomCode)void socket.leave(socket.data.roomCode);
    delete socket.data.roomCode;
    delete socket.data.playerId;
    delete socket.data.gameFamily;
    if(!current)return;
    current.room.leave(current.playerId);
    if(current.room.isEmpty()) {
      current.room.dispose();
      this.rooms.delete(current.room.code);
    }
  }

  private joinRoom<R extends GameRoom|BattleRoyaleRoom|PlanetRunRoom|PlanetGunRoom>(
    socket:GameSocket,room:R,name:unknown,token?:string
  ):ReturnType<R["join"]> {
    const returning=typeof token==="string"&&token ? [...room.players.values()].find(player=>player.sessionToken===token):undefined;
    if (this.offline && !returning) return { ok: false, error: "Offline play is solo only." } as ReturnType<R["join"]>;
    if(returning&&this.profiles.boundKey(returning)!==socket.data.profileKey)
      return {ok:false,error:"Sign in as the original pilot to resume this room."} as ReturnType<R["join"]>;
    return room.join(socket,name,token) as ReturnType<R["join"]>;
  }

  private trackRoom<T extends GameRoom|BattleRoyaleRoom|PlanetRunRoom|PlanetGunRoom>(room:T):T {
    room.onProgress=(players, settlement)=>this.profiles.capture(players, this.offline ? settlement : undefined);
    if (!this.offline) room.onCareer=(family,id,entries)=>this.profiles.recordCareer(family,id,entries);
    return room;
  }
  private attachProfile<T extends import("@planetfall/shared").JoinResult|BrJoinResult|import("@planetfall/shared").PrJoinResult|import("@planetfall/shared").PgJoinResult>(socket:GameSocket,room:GameRoom|BattleRoyaleRoom|PlanetRunRoom|PlanetGunRoom,result:T):T {
    if(result.ok&&typeof socket.data.profileKey==="string"){
      const player=room.players.get(result.playerId);if(player)this.profiles.bind(player,socket.data.profileKey);
      if(room instanceof GameRoom&&room.matchmaking)this.publicMatches.reattach(socket,room,result.playerId);
      return {...result,room:room.view()} as T;
    }
    return result;
  }

  private current(socket: GameSocket): { room: GameRoom | BattleRoyaleRoom | PlanetRunRoom | PlanetGunRoom; playerId: string } | null {
    const code = socket.data.roomCode as string | undefined;
    const playerId = socket.data.playerId as string | undefined;
    const room = code ? this.rooms.get(code) : undefined;
    return room && playerId ? { room, playerId } : null;
  }

  private currentClassic(socket: GameSocket): { room: GameRoom; playerId: string } | null {
    const current = this.current(socket); return current?.room instanceof GameRoom ? { room: current.room, playerId: current.playerId } : null;
  }

  private currentBr(socket: GameSocket): { room: BattleRoyaleRoom; playerId: string } | null {
    const current = this.current(socket); return current?.room instanceof BattleRoyaleRoom ? { room: current.room, playerId: current.playerId } : null;
  }

  private currentPr(socket:GameSocket):{room:PlanetRunRoom;playerId:string}|null {
    const c=this.current(socket);return c?.room instanceof PlanetRunRoom?{room:c.room,playerId:c.playerId}:null;
  }

  private currentPg(socket:GameSocket):{room:PlanetGunRoom;playerId:string}|null {const c=this.current(socket);return c?.room instanceof PlanetGunRoom?{room:c.room,playerId:c.playerId}:null;}

  private makeCode(): string {
    for (;;) {
      const bytes = randomBytes(6);
      let code = "";
      for (const byte of bytes) code += ALPHABET[byte % ALPHABET.length];
      if (!this.rooms.has(code)) return code;
    }
  }

  private reply(ack: unknown, result: JoinResult): void {
    if (typeof ack === "function") (ack as (value: JoinResult) => void)(result);
  }

  private replyBr(ack: unknown, result: BrJoinResult): void {
    if (typeof ack === "function") (ack as (value: BrJoinResult) => void)(result);
  }
}
