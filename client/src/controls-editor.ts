import {
  BINDING_ACTION_LABELS, BINDING_CONTEXTS, bindingActions, bindingTokenLabel, getBindingTokens,
  type BindingAction, type BindingContext, type BindingSettings,
} from "./input-bindings";
import {mouseButtonIcon} from "./mouse-button-icon";
import "./controls-editor.css";

export interface ControlsEditorView {
  context: BindingContext;
  settings: BindingSettings;
  capturing: BindingAction | null;
  capturingSlot?: number;
  error: string;
}
const contexts:Record<BindingContext,string>={
  common:"Common controls",planetfall:"Planetfall", "battle-royale":"PlanetRoyale", "planet-run":"PlanetRun",
  "planet-run:spectator":"PlanetRun · Spectator", "planet-gun":"PlanetGun",
  "planet-gun:planetstrike":"PlanetGun · PlanetStrike", "planet-gun:planetwatch":"PlanetGun · PlanetWatch",
  "planet-gun:planetsiege":"PlanetGun · PlanetSiege", "planet-gun:planetzombies":"PlanetGun · PlanetZombies",
  "planet-gun:spectator":"PlanetGun · Spectator",
};

export function createControlsEditor(doc:Document) {
  const el=<K extends keyof HTMLElementTagNameMap>(tag:K,cls:string,label="")=>{
    const node=doc.createElement(tag);node.className=cls;node.textContent=label;return node;
  };
  const button=(cls:string,label:string,ignore=false)=>{
    const node=el("button",cls,label);node.type="button";
    if(ignore)node.dataset.bindingIgnore="true";
    return node;
  };
  const root=el("details","controls-editor"),summary=el("summary","controls-heading","Controls");
  summary.dataset.bindingIgnore="true";
  const panel=el("div","controls-panel"),toolbar=el("div","controls-toolbar");
  const label=el("label","controls-mode","Game mode"),select=el("select","controls-context");
  select.dataset.bindingIgnore="true";
  for(const context of BINDING_CONTEXTS){
    const option=el("option","",contexts[context]);option.value=context;select.append(option);
  }
  label.append(select);
  const familyLabel=el("label","controls-mode","Game family"),family=el("select","controls-family");
  family.dataset.bindingIgnore="true";
  for(const [value,name] of [["common","Common controls"],["planetfall","Classic / Chaos"],["battle-royale","PlanetRoyale"],["planet-run","PlanetRun"],["planet-gun","PlanetGun"]]){
    const option=el("option","",name);option.value=value;family.append(option);
  }
  familyLabel.append(family);
  const resetMode=button("controls-reset-mode","Reset this mode",true);
  const resetAll=button("controls-reset-all","Reset all bindings",true);
  toolbar.append(familyLabel,label,resetMode,resetAll);
  const feedback=el("div","controls-feedback"),status=el("span","controls-status"),cancel=button("controls-cancel","Cancel",true);
  status.setAttribute("role","status");status.setAttribute("aria-live","polite");
  feedback.hidden=true;cancel.hidden=true;feedback.append(status,cancel);
  const help=el("p","controls-help","Choose a mode, then change a primary or secondary binding. Esc cancels capture; Delete removes that slot. Reset restores defaults for this mode.");
  const list=el("div","controls-rows");list.setAttribute("role","group");list.setAttribute("aria-label","Keyboard and mouse bindings");
  panel.append(toolbar,help,feedback,list);root.append(summary,panel);
  let current:BindingContext|null=null,capturing:BindingAction|null=null,disposed=false;
  const rows=new Map<BindingAction,{change:HTMLButtonElement;secondary:HTMLButtonElement;reset:HTMLButtonElement;source:HTMLElement;signature:string}>();
  function clearRows(){
    for(const {change,secondary,reset} of rows.values()){change.onclick=null;secondary.onclick=null;reset.onclick=null;}
    rows.clear();list.replaceChildren();
  }
  function build(context:BindingContext){
    clearRows();list.scrollTop=0;
    for(const action of bindingActions(context)){
      const name=BINDING_ACTION_LABELS[action],row=el("div","controls-row"),caption=el("span","controls-action",name);
      const change=button("controls-binding",""),secondary=button("controls-secondary",""),source=el("small","controls-source"),reset=button("controls-reset","Reset",true);
      change.dataset.action=action;reset.setAttribute("aria-label",`Restore default for ${name}`);
      caption.append(source);
      change.onclick=()=>api.onCapture?.(action);secondary.onclick=()=>api.onCapture?.(action,1);reset.onclick=()=>api.onReset?.(action);
      row.append(caption,change,secondary,reset);list.append(row);rows.set(action,{change,secondary,reset,source,signature:""});
    }
  }
  function render(view:ControlsEditorView){
    if(disposed)return;
    if(current!==view.context){
      current=view.context;family.value=current.split(":")[0];
      select.replaceChildren();
      for(const context of BINDING_CONTEXTS.filter(value=>value.split(":")[0]===family.value)){
        const option=el("option","",contexts[context]);option.value=context;select.append(option);
      }
      select.value=current;build(current);
    }
    capturing=view.capturing;
    for(const [action,row] of rows){
      const tokens=getBindingTokens(view.settings,view.context,action);
      const overridden=view.settings.overrides[view.context]?.[action]!==undefined;
      const inherited=view.context!=="common"&&view.settings.overrides.common?.[action]!==undefined;
      const signature=`${inherited}:${capturing===action}:${view.capturingSlot??0}:${overridden}:${tokens.join("|")}`;
      if(signature===row.signature)continue;
      row.signature=signature;row.source.textContent=overridden?(view.context==="common"?"Shared":"Mode override"):inherited?"Inherited":"Default";
      for(const [slot,control] of [row.change,row.secondary].entries()){
        const listening=capturing===action&&(view.capturingSlot??0)===slot;
        control.dataset.capturing=String(listening);
        const selected=slot===0?tokens.slice(0,1):tokens.slice(1);
        control.setAttribute("aria-label",listening?`Listening for ${BINDING_ACTION_LABELS[action]}`:`Change ${slot===0?"primary":"secondary"} ${BINDING_ACTION_LABELS[action]} (${selected.map(bindingTokenLabel).join(" / ")||"unbound"})`);
        control.replaceChildren();
        if(listening||!selected.length){control.textContent=listening?"Listening...":slot===0?"Unbound":"+ Secondary";continue;}
        for(const token of selected){
          const key=el("kbd","controls-key");
          if(token==="Mouse0"||token==="Mouse2")key.innerHTML=mouseButtonIcon(bindingTokenLabel(token));
          else key.textContent=bindingTokenLabel(token);
          control.append(key);
        }
      }
    }
    const instructions=capturing ? `Press a key, click a mouse button, or scroll for ${BINDING_ACTION_LABELS[capturing]}.` : "";
    const message=[view.error,instructions].filter(Boolean).join(" ");
    if(status.textContent!==message)status.textContent=message;
    feedback.hidden=!message;cancel.hidden=!capturing;
  }
  const api={
    root,render,
    onContext:null as ((context:BindingContext)=>void)|null,
    onCapture:null as ((action:BindingAction,slot?:number)=>void)|null,
    onCancel:null as (()=>void)|null,
    onReset:null as ((action:BindingAction)=>void)|null,
    onResetMode:null as (()=>void)|null,
    onResetAll:null as (()=>void)|null,
    focus(){if(!disposed)(root.open?select:summary).focus();},
    dispose(){
      if(disposed)return;disposed=true;
      clearRows();select.onchange=family.onchange=null;root.ontoggle=null;cancel.onclick=resetAll.onclick=resetMode.onclick=null;
      api.onContext=api.onCapture=api.onCancel=api.onReset=api.onResetAll=api.onResetMode=null;
      root.remove();root.replaceChildren();
    },
  };
  select.onchange=()=>{const context=select.value as BindingContext;if(BINDING_CONTEXTS.includes(context))api.onContext?.(context);};
  family.onchange=()=>api.onContext?.(family.value as BindingContext);
  resetMode.onclick=()=>api.onResetMode?.();
  cancel.onclick=()=>api.onCancel?.();resetAll.onclick=()=>api.onResetAll?.();
  root.ontoggle=()=>{if(!root.open&&capturing)api.onCancel?.();};
  return api;
}
