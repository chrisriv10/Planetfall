import {createAccountPanel,type AccountPanelView} from "./account-panel";
import {AccountPreferenceSync,type AccountPreferenceRevision} from "./account-preference-sync";
import {clearNetworkProfile,getGuestProfile,GUEST_TOKEN_KEY,type GameSocket} from "./network";
import type {AccountControls} from "@planetfall/shared";
import {isDesktopGuest,isOfflineGame} from "./desktop-environment";

type Choice = "link" | "existing" | "new";
type AccountAction = "google" | "guest" | "account" | "signout" | "switch" | "retry" | "close";
type Auth = {profile?:true;profileToken?:string;accountTicket?:string};
type Account = NonNullable<AccountPanelView["account"]>;
type SessionReply = {state:"signed-in";account:Account;ticket:string;preferences:AccountPreferenceRevision;context:string;claimedGuest:boolean} |
  {state:"conflict"|"unlinked";account:Account;context:string} | {state:"guest"|"disabled"};
const INTENT = "planetfall:account-intent";
const RETURN_PENDING = "planetfall:account-return-pending";
const GUEST_SELECTED = "planetfall:account-continue-guest";
const RETRY_AT = "planetfall:account-retry-at";
const APPROVAL = "planetfall:account-approval";
const CHANGE = "planetfall:account-change";
const ACTIVE_ACCOUNT = "planetfall:account-active";
const linkWindowMs = 10 * 60_000;

class AccountRequestError extends Error {
  constructor(readonly status:number) {super("Account request failed");}
}

function pendingReturn(): "link" | "new" | undefined {
  const [choice,expires] = (sessionStorage.getItem(RETURN_PENDING)??"").split(":");
  if((choice==="link"||choice==="new")&&Number(expires)>Date.now())return choice;
  sessionStorage.removeItem(RETURN_PENDING);
}

interface AccountHooks {
  leaveRoom:()=>Promise<boolean>;
  clearRoom:()=>void;
  render:()=>void;
  applyPreferences:()=>void;
  guestControls:()=>AccountControls;
  cosmeticName:()=>string|undefined;
  overlay:(open:boolean)=>void;
  notify:(message:string)=>void;
}

export class AccountClient {
  private readonly desktopGuestOnly=isDesktopGuest()||isOfflineGame();
  readonly preferences:AccountPreferenceSync;
  readonly panel = createAccountPanel(action=>void this.act(action));
  private socket!:GameSocket;
  private state:AccountPanelView["state"]="guest";
  private account:Account|undefined;
  private context="";
  private pendingContext="";
  private firstTicket:string|undefined;
  private feedback="";
  private generation=0;
  private busy=false;
  private actionPending=false;
  private focus:HTMLElement|null=null;
  private waitingForAccount=false;
  private ticketRetries=0;
  private restartSignIn:"google"|"switch"|undefined;
  private retryAt=0;
  private retryTimer:ReturnType<typeof setTimeout>|undefined;

  constructor(private hooks:AccountHooks) {
    this.preferences=new AccountPreferenceSync(hooks.applyPreferences,message=>this.report(message),()=>this.expire());
    const savedRetryAt=Number(sessionStorage.getItem(RETRY_AT));
    if(savedRetryAt>Date.now()&&savedRetryAt<=Date.now()+3600_000)this.setRetryWindow(savedRetryAt);
  }

  attach(socket:GameSocket):void {
    this.socket=socket;
    socket.on("profile:ready",()=>this.render());
    socket.on("profile:state",()=>this.render());
    socket.on("connect",()=>{this.ticketRetries=0;});
    socket.on("connect_error",error=>{
      if(!this.context||this.busy||socket.active||error.message!=="Planetfall account session unavailable")return;
      if(this.ticketRetries++===0)socket.connect();
      else this.deferAccount();
    });
    socket.on("account:ended",reason=>{
      if(this.busy)return;
      if(reason==="linked")void this.restore();
      else if(reason==="unavailable")this.deferAccount();
      else this.expire(reason==="signed-out"?"Signed out on this browser.":undefined);
    });
    socket.on("disconnect",reason=>{
      if(reason==="io server disconnect"&&this.context&&!this.busy)this.deferAccount();
    });
    addEventListener("storage",event=>{
      if(event.key===CHANGE&&!this.changing&&!sessionStorage.getItem(GUEST_SELECTED))void this.restore(false);
    });
    document.addEventListener("visibilitychange",()=>{
      if(document.hidden&&this.context)void this.preferences.flush();
    });
  }

  start():void {
    if(this.desktopGuestOnly){
      sessionStorage.removeItem(INTENT);sessionStorage.removeItem(RETURN_PENDING);sessionStorage.removeItem(APPROVAL);localStorage.removeItem(ACTIVE_ACCOUNT);
      this.state="guest";this.connect();return;
    }
    const url=new URL(location.href);
    const returned=url.searchParams.get("account");
    if(returned!==null){url.searchParams.delete("account");history.replaceState(history.state,"",url);}
    const intent=sessionStorage.getItem(INTENT);
    sessionStorage.removeItem(INTENT);
    if(returned==="return"&&(intent==="link"||intent==="new")){
      sessionStorage.setItem(RETURN_PENDING,`${intent}:${Date.now()+linkWindowMs}`);
      sessionStorage.removeItem(GUEST_SELECTED);
      void this.restore(true,intent);
    } else if(returned==="failed") {
      sessionStorage.removeItem(RETURN_PENDING);
      this.restartSignIn=intent==="new"?"switch":"google";
      this.state="unavailable";
      this.feedback="Google sign-in did not complete. You can try again or continue as a guest.";
      this.open();
      this.connect();
    } else {
      const pending=pendingReturn();
      if(pending)void this.restore(true,pending);
      else if(sessionStorage.getItem(GUEST_SELECTED))this.connect();
      else void this.restore(false);
    }
  }

  async credentials():Promise<Auth> {
    if(this.desktopGuestOnly||!this.context)return {profile:true,profileToken:localStorage.getItem(GUEST_TOKEN_KEY)??undefined};
    if(this.firstTicket){const ticket=this.firstTicket;this.firstTicket=undefined;return {accountTicket:ticket};}
    const context=this.context;
    try {
      const result=await this.session("existing",context);
      if(context===this.context&&result.state==="signed-in"&&result.context===context) {
        this.preferences.refresh(context,result.preferences);
        return {accountTicket:result.ticket};
      }
    } catch(error) {
      if(context===this.context)queueMicrotask(()=>{if(context===this.context)this.deferAccount(this.failureMessage(error,"Your account couldn’t be verified. Try again, or continue as a guest."));});
      return {accountTicket:"unavailable"};
    }
    if(context===this.context)queueMicrotask(()=>{if(context===this.context)this.expire();});
    return {accountTicket:"unavailable"};
  }

  get signedIn():boolean {return !this.desktopGuestOnly&&Boolean(this.context);}
  get changing():boolean {return this.busy||this.actionPending;}
  open():void {
    if(!this.panel.root.hidden)return;
    this.focus=document.activeElement instanceof HTMLElement?document.activeElement:null;
    this.panel.root.hidden=false;
    this.render();
    this.hooks.overlay(true);
  }
  close():void {
    this.panel.root.hidden=true;
    this.hooks.overlay(false);
    if(this.focus?.isConnected&&this.focus.offsetParent!==null)this.focus.focus();
    this.focus=null;
  }

  private render():void {
    this.panel.render({state:this.state,account:this.account,profile:getGuestProfile()??undefined,
      cosmeticName:this.hooks.cosmeticName(),feedback:this.feedback,desktopGuestOnly:this.desktopGuestOnly,retryDelayed:this.retryAt>Date.now()});
    this.hooks.render();
  }

  private report(message:string):void {
    this.feedback=message;
    this.render();
    if(this.panel.root.hidden)this.hooks.notify(message);
  }

  private resetIdentity():void {
    this.socket.disconnect();
    this.socket.sendBuffer.length=0;
    clearNetworkProfile();
    this.context="";
    this.pendingContext="";
    this.ticketRetries=0;
    this.firstTicket=undefined;
    this.account=undefined;
    this.hooks.clearRoom();
    this.preferences.deactivate();
  }

  private connect():void {this.render();this.socket.connect();}

  private expire(message="Your account session ended. Sign in again to recover your progression."):void {
    if(!this.context)return;
    ++this.generation;
    sessionStorage.removeItem(APPROVAL);
    localStorage.removeItem(ACTIVE_ACCOUNT);
    this.resetIdentity();
    this.state="guest";
    this.busy=false;
    this.report(message);
    this.connect();
  }

  private deferAccount(message="Your account couldn’t be verified. Try again, or continue as a guest."):void {
    ++this.generation;
    this.resetIdentity();
    this.busy=false;
    this.waitingForAccount=true;
    this.state="unavailable";
    this.feedback=message;
    this.open();
    this.render();
  }

  private async restore(show=false,choice?:Choice,expectedContext?:string):Promise<void> {
    if(this.desktopGuestOnly){this.state="guest";this.connect();return;}
    if(this.busy)return;
    const generation=++this.generation;
    this.busy=true;
    this.state="busy";
    if(show)this.open();
    this.render();
    const guestToken=localStorage.getItem(GUEST_TOKEN_KEY);
    const approval=!choice?sessionStorage.getItem(APPROVAL):null;
    const guestControls=this.hooks.guestControls();
    try {
      let result:SessionReply;
      try {result=await this.session(approval?"existing":choice,expectedContext??approval??undefined,guestToken);}
      catch(error){if(!approval||!(error instanceof AccountRequestError)||error.status!==409)throw error;result=await this.session(undefined,undefined,guestToken);}
      if(generation!==this.generation)return;
      sessionStorage.removeItem(RETURN_PENDING);
      if(result.state==="signed-in") {
        if(result.claimedGuest&&guestToken&&localStorage.getItem(GUEST_TOKEN_KEY)===guestToken)localStorage.removeItem(GUEST_TOKEN_KEY);
        this.resetIdentity();
        this.context=result.context;
        this.firstTicket=result.ticket;
        this.account=result.account;
        this.state="signed-in";
        this.waitingForAccount=false;
        this.feedback=show?(result.claimedGuest?"Guest progress linked to your Google account.":"Signed in with Google."):"";
        sessionStorage.setItem(APPROVAL,result.context);
        localStorage.setItem(ACTIVE_ACCOUNT,"1");
        this.preferences.activate(result.context,result.preferences,result.claimedGuest?guestControls:undefined);
        if(show)this.announce();
      } else {
        if(this.context)this.resetIdentity();
        sessionStorage.removeItem(APPROVAL);
        const expired=result.state==="guest"&&localStorage.getItem(ACTIVE_ACCOUNT)!==null;
        localStorage.removeItem(ACTIVE_ACCOUNT);
        this.waitingForAccount=false;
        this.account="account" in result?result.account:undefined;
        this.pendingContext="context" in result?result.context:"";
        this.state=result.state==="disabled"?"disabled":result.state==="conflict"?"conflict":show&&result.state==="guest"?"unavailable":"guest";
        this.feedback=result.state==="unlinked"?"Sign in with Google to finish setting up this account.":
          this.state==="unavailable"?"Google sign-in did not complete.":expired?"Your account session ended. Sign in again to recover your progression.":"";
        if(this.state==="unavailable")this.restartSignIn=choice==="new"?"switch":"google";
        if(this.state==="conflict")this.open();
      }
      this.connect();
    } catch(error) {
      if(generation!==this.generation)return;
      const message=this.failureMessage(error,"We couldn’t check your account. Please try again.");
      if(!this.context&&(Boolean(pendingReturn())||localStorage.getItem(ACTIVE_ACCOUNT))){this.deferAccount(message);return;}
      // A failed check has no authority to switch a currently active account.
      this.state=this.context?"signed-in":show?"unavailable":"guest";
      if(show||error instanceof AccountRequestError&&error.status===429)this.report(message);
      this.connect();
    } finally {if(generation===this.generation)this.busy=false;}
  }

  private async act(action:AccountAction):Promise<void> {
    if(action==="close"){this.close();return;}
    if(this.desktopGuestOnly){
      if(action==="guest")this.close();
      else this.report("Google account progress is available in the browser version. Use Planetfall → Open browser version.");
      return;
    }
    if(this.changing||(this.retryAt>Date.now()&&action!=="guest"))return;
    this.actionPending=true;
    try {await this.runAction(action);}
    finally {this.actionPending=false;}
  }

  private async runAction(action:Exclude<AccountAction,"close">):Promise<void> {
    if(action==="account") {
      if(await this.hooks.leaveRoom())await this.restore(true,"existing",this.pendingContext);
      return;
    }
    if(action==="retry") {
      const pending=pendingReturn();
      if(pending||!this.restartSignIn){await this.restore(true,pending);return;}
      action=this.restartSignIn;
    }
    if(action==="guest"&&this.state!=="conflict"){
      if(this.waitingForAccount){
        this.waitingForAccount=false;
        sessionStorage.removeItem(RETURN_PENDING);
        sessionStorage.setItem(GUEST_SELECTED,"1");
        this.state="guest";
        this.connect();
      }
      this.close();return;
    }
    if(!await this.hooks.leaveRoom())return;
    const previous=this.state;
    let signingIn=action==="google";
    this.busy=true;
    this.state="busy";
    this.render();
    try {
      if(action!=="google") {
        const context=this.context||this.pendingContext;
        if(this.context)await this.preferences.flush();
        const response=await this.post("sign-out",{context:context||undefined});
        sessionStorage.removeItem(APPROVAL);
        localStorage.removeItem(ACTIVE_ACCOUNT);
        this.resetIdentity();
        this.state="guest";
        this.feedback=action==="guest"?"Your guest progress is ready.":"Signed out. Guest play is available.";
        this.announce();
        if(action!=="switch") {this.connect();if(action==="guest")this.close();return;}
        signingIn=true;
      }
      sessionStorage.removeItem(GUEST_SELECTED);
      const response=await this.post("start",{switchAccount:action==="switch"});
      const {url}=await response.json() as {url:string};
      if(typeof url!=="string"||!url)throw new Error("No sign-in destination");
      const destination=new URL(url,location.origin);
      if((destination.origin!==location.origin&&destination.protocol!=="https:")||destination.username||destination.password)
        throw new Error("Invalid sign-in destination");
      sessionStorage.setItem(INTENT,action==="switch"?"new":"link");
      location.assign(destination.href);
    } catch(error) {
      if(signingIn)sessionStorage.removeItem(INTENT);
      const disabled=signingIn&&error instanceof AccountRequestError&&error.status===404;
      this.state=this.context?"signed-in":previous==="conflict"&&action==="guest"?"conflict":disabled?"disabled":"unavailable";
      this.restartSignIn=signingIn&&!disabled?action==="switch"?"switch":"google":undefined;
      this.report(this.failureMessage(error,signingIn
        ? disabled?"Google sign-in is not enabled here.":"Google sign-in is unavailable right now. Guest play is still available."
        :"Sign-out could not be confirmed. Please try again."));
      this.connect();
    } finally {this.busy=false;}
  }

  private announce():void {localStorage.setItem(CHANGE,crypto.randomUUID());}

  private failureMessage(error:unknown,fallback:string):string {
    if(!(error instanceof AccountRequestError)||error.status!==429)return fallback;
    return "Too many account requests. Try again when the button is available. Guest play is still available.";
  }

  private async post(endpoint:string,body:object={}):Promise<Response> {
    if(this.desktopGuestOnly)return Promise.reject(new Error("Desktop account linking is not supported."));
    if(this.retryAt>Date.now())throw new AccountRequestError(429);
    const response=await fetch(`/api/account/${endpoint}`,{method:"POST",headers:{"Content-Type":"application/json"},
      cache:"no-store",signal:AbortSignal.timeout(15_000),body:JSON.stringify(body)});
    if(response.status===429){
      const value=response.headers.get("Retry-After")??"";
      const seconds=/^\d{1,6}$/.test(value)?Math.min(3600,Math.max(1,Number(value))):60;
      this.setRetryWindow(Date.now()+seconds*1000);
    }
    if(!response.ok)throw new AccountRequestError(response.status);
    return response;
  }

  private setRetryWindow(until:number):void {
    this.retryAt=until;
    sessionStorage.setItem(RETRY_AT,String(until));
    clearTimeout(this.retryTimer);
    this.retryTimer=setTimeout(()=>{
      sessionStorage.removeItem(RETRY_AT);
      this.render();
    },Math.max(0,until-Date.now()));
  }

  private async session(choice?:Choice,context?:string,token=localStorage.getItem(GUEST_TOKEN_KEY)):Promise<SessionReply> {
    try {
      const response=await this.post("session",{choice,context,guestToken:token??undefined});
      return await response.json() as SessionReply;
    } catch(error){
      if(error instanceof AccountRequestError&&error.status===404)return {state:"disabled"};
      throw error;
    }
  }
}
