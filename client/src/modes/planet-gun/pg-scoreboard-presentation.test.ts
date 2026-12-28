import {describe,expect,it,vi} from "vitest";
import type {PgSnapshot} from "@planetfall/shared";
import {createPgScoreboardPresentation,pgScoreboardView} from "./pg-scoreboard-presentation";
vi.mock("../../identity-cosmetic-presentation",()=>({applyIdentityCosmeticPresentation:vi.fn()}));

function snapshot(mode?:object):PgSnapshot {
  return {scores:{solar:21,void:19},players:Array.from({length:12},(_,i)=>({id:`p${i}`,name:i===0?"<img src=x>":`Pilot ${i}`,isBot:i>1,team:i<6?"solar":"void",kills:12-i,deaths:i,equippedCosmetics:{}})),mode} as unknown as PgSnapshot;
}
class Node {
  children:Node[]=[];dataset:Record<string,string>={};attributes:Record<string,string>={};textContent="";className="";scope="";title="";
  classList={add:vi.fn(),remove:vi.fn()};
  ownerDocument={createElement:(tag:string)=>new Node(tag)};
  constructor(public tag="div"){}
  append(...nodes:Node[]){this.children.push(...nodes);}
  replaceChildren(...nodes:Node[]){this.children=nodes;}
  setAttribute(name:string,value:string){this.attributes[name]=value;}
  removeAttribute(name:string){delete this.attributes[name];}
  all(tag:string):Node[]{return [...this.children.filter(n=>n.tag===tag),...this.children.flatMap(n=>n.all(tag))];}
}
describe("PlanetGun scoreboard presentation",()=>{
  it("retains a full 6v6 roster, both totals, local/bot markers and only measured columns",()=>{
    const s=snapshot(),original=s.players.map(p=>p.id),view=pgScoreboardView(s,"p0");
    expect(view.mode).toBe("PlanetGun");expect(view.groups.map(g=>g.rows.length)).toEqual([6,6]);
    expect(view.groups.map(g=>g.total)).toEqual(["21 kills","19 kills"]);
    expect(view.columns.map(c=>c.key)).toEqual(["kills","deaths"]);
    expect(view.groups[0].rows[0].local).toBe(true);expect(s.players.map(p=>p.id)).toEqual(original);
  });
  it("shows tactical round totals, character identity and accurately labelled contribution",()=>{
    for(const id of ["planetwatch","planetsiege","planetstrike"]) {
      const view=pgScoreboardView(snapshot({id,roundScores:{solar:2,void:1},pilots:{p0:{characterId:id==="planetwatch"?"cairn":"rivet",contribution:12.9}}}),"p0");
      expect(view.groups.map(g=>g.total)).toEqual(["2 rounds","1 rounds"]);
      expect(view.groups[0].rows[0].values).toEqual([12,0,12]);
      expect(view.groups[0].rows[1].values[2]).toBeNull();
      expect(view.columns[2].description).toBe(id==="planetwatch"?"Objective time in seconds":"Contribution");
      if(id!=="planetstrike")expect(view.groups[0].rows[0].character).not.toBe("");
    }
  });
  it("groups Zombies cooperatively with actual points, revives and purchases",()=>{
    const view=pgScoreboardView(snapshot({id:"planetzombies",wave:7,pilots:{p0:{points:640,revives:2,purchases:4}}}),"p0");
    expect(view.groups).toHaveLength(1);expect(view.groups[0].total).toBe("Wave 7");
    expect(view.columns.map(c=>c.key)).toEqual(["kills","deaths","points","revives","purchases"]);
    expect(view.groups[0].rows[0].values).toEqual([12,0,640,2,4]);
  });
  it("renders semantic aligned tables with safe names and refreshes only visible changes",()=>{
    const root=new Node(),ui=createPgScoreboardPresentation(root as unknown as HTMLElement),s=snapshot();
    ui.render(s,"p0");
    expect(root.all("table")).toHaveLength(2);expect(root.all("tbody").flatMap(n=>n.children)).toHaveLength(12);
    expect(root.all("span").some(n=>n.textContent==="<img src=x>")).toBe(true);
    expect(root.all("th").filter(n=>n.scope==="col").map(n=>n.attributes["aria-label"])).toEqual(["Pilot","Kills","Deaths","Pilot","Kills","Deaths"]);
    expect(root.all("small").map(n=>n.textContent).filter(s=>s==="YOU")).toHaveLength(1);
    const first=root.children[0];s.serverTime=100;ui.render(s,"p0");expect(root.children[0]).toBe(first);
    s.scores.solar++;ui.render(s,"p0");expect(root.children[0]).not.toBe(first);
    s.players[0].name="Changed";ui.render(s,"p1");expect(root.all("span").some(n=>n.textContent==="Changed")).toBe(true);
    expect(root.all("tr").find(n=>n.dataset.local==="true")?.dataset.playerId).toBe("p1");
    ui.dispose();expect(root.children).toEqual([]);
  });
});
