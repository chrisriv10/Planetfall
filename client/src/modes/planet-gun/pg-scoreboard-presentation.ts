import {PG_MODES, pgResolveHero, pgResolveOperator, type PgSnapshot, type PgTeam} from "@planetfall/shared";
import {applyIdentityCosmeticPresentation} from "../../identity-cosmetic-presentation";
import "./pg-scoreboard-presentation.css";

export interface PgScoreColumn {key:string; label:string; description:string;}
export interface PgScoreRow {
  player:PgSnapshot["players"][number]; local:boolean; character:string; values:(number|null)[];
}
export interface PgScoreGroup {team:PgTeam|"squad"; label:string; total:string; rows:PgScoreRow[];}
export interface PgScoreView {mode:string; columns:PgScoreColumn[]; groups:PgScoreGroup[];}

/** Read-only projection. Contribution is not relabelled as healing or assists. */
export function pgScoreboardView(snapshot:PgSnapshot, localId:string):PgScoreView {
  const mode=snapshot.mode;
  const columns:PgScoreColumn[]=[
    {key:"kills",label:"K",description:"Kills"},
    {key:"deaths",label:"D",description:"Deaths"},
  ];
  if(mode?.id==="planetzombies") columns.push(
    {key:"points",label:"PTS",description:"Available points"},
    {key:"revives",label:"REV",description:"Revives"},
    {key:"purchases",label:"BUY",description:"Purchases"},
  );
  else if(mode) columns.push({key:"contribution",label:mode.id==="planetwatch"?"OBJ s":"CON",description:mode.id==="planetwatch"?"Objective time in seconds":"Contribution"});
  const rows=[...snapshot.players].sort((a,b)=>b.kills-a.kills||a.deaths-b.deaths||a.id.localeCompare(b.id)).map(player=>{
    const pilot=mode?.pilots[player.id];
    const zombie=mode?.id==="planetzombies"?mode.pilots[player.id]:undefined;
    const character=mode?.id==="planetwatch"?pgResolveHero(pilot?.characterId)?.name:mode?.id==="planetsiege"?pgResolveOperator(pilot?.characterId)?.name:undefined;
    const stats:Record<string,number|undefined>={kills:player.kills,deaths:player.deaths,contribution:pilot?.contribution,points:zombie?.points,revives:zombie?.revives,purchases:zombie?.purchases};
    return {player,local:player.id===localId,character:character??"",values:columns.map(c=>Number.isFinite(stats[c.key])?Math.floor(stats[c.key]!):null)};
  });
  const totals=mode&&mode.id!=="planetzombies"?mode.roundScores:snapshot.scores;
  return {
    mode:PG_MODES[mode?.id??"deathmatch"].name,
    columns,
    groups:mode?.id==="planetzombies"
      ?[{team:"squad",label:"Squad",total:`Wave ${mode.wave}`,rows}]
      :(["solar","void"] as const).map(team=>({team,label:team==="solar"?"Solar":"Void",total:`${totals[team]} ${mode?"rounds":"kills"}`,rows:rows.filter(row=>row.player.team===team)})),
  };
}

/** Owns only roster presentation. The caller retains visibility, input and focus. */
export function createPgScoreboardPresentation(root:HTMLElement) {
  const doc=root.ownerDocument;
  let signature="";
  root.classList.add("pg-score-comparison");
  function element<K extends keyof HTMLElementTagNameMap>(tag:K, text?:string, className?:string) {
    const el=doc.createElement(tag);
    if(text!==undefined)el.textContent=text;
    if(className)el.className=className;
    return el;
  }
  return {
    render(snapshot:PgSnapshot,localId:string) {
      const view=pgScoreboardView(snapshot,localId);
      // Exclude motion/health so ordinary snapshots do not rebuild the table.
      const next=JSON.stringify([view.mode,view.columns,view.groups.map(group=>[group.team,group.total,group.rows.map(({player,local,character,values})=>[player.id,player.name,player.isBot,player.team,player.equippedCosmetics["calling-card"],player.equippedCosmetics.emblem,local,character,values])])]);
      if(next===signature)return;
      signature=next;
      root.setAttribute("aria-label",`${view.mode} scoreboard`);
      root.replaceChildren(...view.groups.map(group=>{
        const section=element("section",undefined,"pg-score-team");
        section.dataset.team=group.team;
        const heading=element("h3",undefined,"pg-score-team-heading");
        heading.append(element("span",group.label),element("strong",group.total));
        const table=element("table");
        table.setAttribute("aria-label",`${group.label} players`);
        const head=element("thead"),headRow=element("tr");
        for(const column of [{label:"Pilot",description:"Pilot"},...view.columns]) {
          const cell=element("th",column.label);cell.scope="col";cell.title=column.description;cell.setAttribute("aria-label",column.description);headRow.append(cell);
        }
        head.append(headRow);
        const body=element("tbody");
        for(const entry of group.rows) {
          const row=element("tr");row.dataset.team=entry.player.team;row.dataset.local=String(entry.local);row.dataset.playerId=entry.player.id;
          const identity=element("th");identity.scope="row";
          const name=element("span",entry.player.name,"pg-score-name");name.dataset.identityName="";name.title=entry.player.name;
          const badges=element("span",undefined,"pg-score-badges");
          if(entry.local)badges.append(element("small","YOU"));
          if(entry.player.isBot)badges.append(element("small","BOT"));
          identity.append(name,badges);
          if(entry.character)identity.append(element("span",entry.character,"pg-score-character"));
          applyIdentityCosmeticPresentation(identity,entry.player.equippedCosmetics);
          row.append(identity,...entry.values.map(value=>element("td",value===null?"—":String(value))));
          body.append(row);
        }
        table.append(head,body);section.append(heading,table);return section;
      }));
    },
    dispose(){signature="";root.replaceChildren();root.classList.remove("pg-score-comparison");root.removeAttribute("aria-label");},
  };
}
