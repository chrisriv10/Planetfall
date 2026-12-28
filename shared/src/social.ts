import type {GameFamily} from "./game-family.js";

export type SocialChannel="team"|"party"|"direct";
export type SocialCommand=
 | {kind:"read"|"register"}
 | {kind:"request"|"cancel"|"accept"|"decline"|"remove"|"block"|"unblock"|"mute"|"unmute"|"invite"|"withdraw"|"dismiss"|"join";code:string}
 | {kind:"preferences";direct:boolean;presence:boolean;roomChat:boolean}
 | {kind:"send";channel:SocialChannel;code?:string;text:string}
 | {kind:"report";id:string};
export interface SocialContact {
 code:string;
 relation:"friend"|"incoming"|"outgoing"|"blocked"|"muted";
 online?:boolean;
 muted:boolean;
 invited?:boolean;
 sent?:boolean;
}
export interface SocialState {
 code:string;presence:boolean;direct:boolean;roomChat:boolean;
 contacts:SocialContact[];
}
export interface SocialMessage {id:string;from:string;to?:string;channel:SocialChannel;text:string}
export type SocialReply={ok:false;error:string}|{ok:true;state?:SocialState;join?:{family:GameFamily;code:string}};
