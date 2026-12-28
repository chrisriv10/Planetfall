/** A status, outside the tab order. Selecting a family is the only action. */
export function createModeWarningArt(){
  const root=document.createElement("aside");
  root.id="mode-warning";
  root.hidden=true;
  root.setAttribute("role","status");
  root.setAttribute("aria-atomic","true");
  const title=document.createElement("span"),stage=document.createElement("strong");
  title.id="mode-warning-title";
  root.append(stage,title);
  return {root,title,stage};
}
