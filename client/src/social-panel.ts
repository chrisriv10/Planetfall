import type {GameFamily,SocialCommand,SocialMessage,SocialState} from "@planetfall/shared";
import type {GameSocket} from "./network";
import "./social-panel.css";

function el<K extends keyof HTMLElementTagNameMap>(tag:K,text=""){
 const node=document.createElement(tag);node.textContent=text;return node;
}
function button(text:string,click:()=>void){
 const b=el("button",text);b.type="button";b.onclick=click;return b;
}
export function createSocialPanel(socket:GameSocket,ui:{
 capture:(open:boolean)=>void;canOpen:()=>boolean;join:(code:string,family:GameFamily)=>void;
}){
 const root=el("dialog"),head=el("header"),title=el("h2","Friends"),nav=el("nav"),status=el("p"),body=el("section");
 root.className="pilot-social";title.id="social-heading";root.setAttribute("aria-labelledby",title.id);
 const toggle=button("Friends",open);
 toggle.id="social-toggle";toggle.hidden=true;toggle.setAttribute("aria-haspopup","dialog");
 head.append(title,button("Close",()=>root.close()));
 status.className="social-status";status.setAttribute("role","status");body.className="social-body";
 root.append(head,nav,status,body);document.body.append(toggle,root);
 let state:SocialState|undefined,chat=false,recipient="party",generation=0,request=0;
 const messages:SocialMessage[]=[];
 const log=el("div");log.className="social-messages";log.setAttribute("role","log");
 const friends=button("Friends",()=>{chat=false;render();});
 const conversation=button("Messages",()=>{chat=true;render();});
 nav.append(friends,conversation);
 let timer:number|undefined;
 const options=[["presence","Show online to friends"],["direct","Messages from friends"],["roomChat","Party and team messages"]] as const;
 let saving=false;
 const controls=options.map(([key,label])=>{
  const text=el("label"),check=el("input");check.type="checkbox";text.append(check,label);
  check.onchange=async()=>{
   const user=state;if(!user||saving)return;
   const value=check.checked,epoch=generation;
   saving=true;request++;
   for(const c of controls)c.check.disabled=true;
   status.textContent="Saving…";
   const saved=await command({kind:"preferences",presence:user.presence,direct:user.direct,roomChat:user.roomChat,[key]:value});
   if(epoch!==generation)return;
   saving=false;
   // The command acknowledges a committed update before the refresh read
   // necessarily returns. Never reset the switch to the pre-write snapshot.
   if(saved&&state?.code===user.code)state={...state,[key]:value};
   syncOptions();
   if(root.open&&!chat&&state&&key==="direct")renderContacts(state);
  };
  return {key,text,check};
 });
 function syncOptions(){
  for(const {key,check} of controls){
   check.disabled=saving;
   if(!saving)check.checked=state?.[key]??false;
  }
 }
 function open(){
  if(toggle.hidden||root.open||!ui.canOpen())return;
  if(document.pointerLockElement)document.exitPointerLock();
  ui.capture(true);root.showModal();toggle.textContent="Friends";status.textContent="Connecting…";
  body.replaceChildren();void command({kind:"read"});
  timer=window.setInterval(()=>{if(!chat&&!body.contains(document.activeElement))void command({kind:"read"});},20000);
 }
 root.addEventListener("close",()=>{
  generation++;saving=false;window.clearInterval(timer);ui.capture(false);body.replaceChildren();log.replaceChildren();status.textContent="";
 });
 root.addEventListener("keydown",e=>e.stopPropagation());
 async function command(c:SocialCommand){
  if(!socket.connected)return false;
  const epoch=generation;
  const n=c.kind==="read"?++request:0;
  try{
   const reply=await socket.timeout(4500).emitWithAck("social:command",c);
   if(epoch!==generation||!root.open||n&&n!==request)return false;
   if(!reply.ok){status.textContent=reply.error;return false;}
   if(reply.join){root.close();ui.join(reply.join.code,reply.join.family);return true;}
   if(c.kind==="register"||c.kind==="read"){
    const changed=JSON.stringify(state)!==JSON.stringify(reply.state);
    const samePilot=state&&state.code===reply.state?.code;
    state=reply.state;
    if(changed||!body.childElementCount){
     if(samePilot&&state&&!chat&&body.contains(controls[0].text)){
      syncOptions();renderContacts(state);
     }else render();
    }
    if(status.textContent==="Connecting…")status.textContent="";
   }else status.textContent=c.kind==="report"?"Message reported.":c.kind==="send"?"Sent.":"Updated.";
   return true;
  }catch{if(epoch===generation)status.textContent="Friends unavailable. Try again.";return false;}
 }
 function row(...nodes:HTMLElement[]){
  const r=el("div");r.className="social-row";r.append(...nodes);body.append(r);return r;
 }
 function action(label:string,c:SocialCommand){return button(label,()=>void command(c));}
 function render(){
  const user=state;
  body.replaceChildren();nav.hidden=!user;nav.style.display=user?"":"none";
  if(!user){
   body.append(el("p","Create a friend code to connect with other pilots. Activity and messages are private by default."),action("Create my code",{kind:"register"}));return;
  }
  friends.setAttribute("aria-pressed",String(!chat));conversation.setAttribute("aria-pressed",String(chat));
  if(chat){renderChat(user);return;}
  row(el("strong","Your code · "+user.code));
  const form=el("form"),input=el("input");input.maxLength=10;input.placeholder="Friend code";input.setAttribute("aria-label","Friend code");
  form.append(input,el("button","Send request"));form.onsubmit=e=>{e.preventDefault();void command({kind:"request",code:input.value.trim().toUpperCase()});};body.append(form);
  syncOptions();
  body.append(...controls.map(c=>c.text));
  renderContacts(user);
 }
 function renderContacts(user:SocialState){
  const last=controls[controls.length-1].text;
  if(!body.contains(last))return;
  while(last.nextSibling)last.nextSibling.remove();
  if(!user.contacts.length)body.append(el("p","Share your code with a friend to start a party."));
  for(const contact of user.contacts){
   const {code,relation}=contact;
   const line=row(el("strong",code),el("span",relation+(contact.online===undefined?"":contact.online?" · online":" · offline")));
   if(relation==="friend"){
    if(user.direct)line.append(button("Message",()=>{recipient=code;chat=true;render();}));
    if(contact.invited)line.append(action("Join",{kind:"join",code}),action("Dismiss",{kind:"dismiss",code}));
    if(contact.sent)line.append(action("Withdraw",{kind:"withdraw",code}));
    else if(toggle.dataset.playing==="true")line.append(action("Invite",{kind:"invite",code}));
    line.append(action("Remove",{kind:"remove",code}));
   }
   if(relation==="incoming")line.append(action("Accept",{kind:"accept",code}),action("Decline",{kind:"decline",code}));
   if(relation==="outgoing")line.append(action("Cancel",{kind:"cancel",code}));
   if(relation==="blocked")line.append(action("Unblock",{kind:"unblock",code}));
   else line.append(action(contact.muted?"Unmute":"Mute",{kind:contact.muted?"unmute":"mute",code}),action("Block",{kind:"block",code}));
  }
 }
 function renderLog(){
  log.replaceChildren();
  for(const m of messages){
   if(m.channel==="direct"?m.from!==recipient&&m.to!==recipient:m.channel!==recipient)continue;
   const entry=el("article");entry.append(el("strong",m.from===state?.code?"You":m.from),el("p",m.text));
   if(m.from!==state?.code){
    const buttons=el("div");buttons.className="social-actions";
    buttons.append(action("Mute",{kind:"mute",code:m.from}),action("Block",{kind:"block",code:m.from}),action("Report",{kind:"report",id:m.id}));entry.append(buttons);
   }
   log.append(entry);
  }
 }
 function renderChat(user:SocialState){
  const channel=el("select");channel.setAttribute("aria-label","Send to");
  if(user.roomChat&&toggle.dataset.playing==="true")channel.append(new Option("Private room","party"),new Option("Team","team"));
  if(user.direct)for(const f of user.contacts)if(f.relation==="friend")channel.append(new Option(f.code,f.code));
  if(!channel.length){body.append(el("p","Enable messages under Friends. Join a room for party and team chat, or add a friend for direct messages."));return;}
  channel.value=recipient;if(!channel.value)channel.selectedIndex=0;
  recipient=channel.value;channel.onchange=()=>{recipient=channel.value;renderLog();};
  const form=el("form"),text=el("input");text.maxLength=160;text.placeholder="Message";text.setAttribute("aria-label","Message");
  const send=async(value:string)=>{
   const dest=recipient;
   if(await command({kind:"send",text:value,...(dest==="party"||dest==="team"?{channel:dest}:{channel:"direct",code:dest})})){
    if(text.value===value)text.value="";
   }
  };
  form.onsubmit=e=>{e.preventDefault();void send(text.value);};
  form.append(text,el("button","Send"));body.append(channel,form);
  row(...["On my way","Need help","Group up"].map(msg=>button(msg,()=>void send(msg))));
  body.append(log);renderLog();
 }
 socket.on("social:available",()=>{toggle.hidden=false;});
 socket.on("social:refresh",()=>{if(root.open)void command({kind:"read"});else toggle.textContent="Friends •";});
 socket.on("social:message",m=>{
  messages.push(m);if(messages.length>60)messages.shift();
  if(root.open&&chat)renderLog();else toggle.textContent="Friends •";
 });
 socket.on("disconnect",()=>{
  generation++;toggle.hidden=true;state=undefined;chat=false;messages.length=0;recipient="party";root.close();
 });
 return {root,open,enabled:()=>!toggle.hidden,setScreen(screen:string){
  toggle.dataset.playing=String(screen!=="home");
  if(screen==="home"){messages.length=0;chat=false;log.replaceChildren();}
 }};
}
