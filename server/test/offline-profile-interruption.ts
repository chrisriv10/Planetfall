import fs from "node:fs";
import {syncBuiltinESMExports} from "node:module";
import {PlayerProfiles} from "../src/player-profiles.js";

// This is a disposable process. Terminate at a real replace operation, before
// the store can return to the room or perform a graceful shutdown.
const [file,token,id,boundary] = process.argv.slice(2);
const store = PlayerProfiles.offline(file);
const {key} = store.open(token);
const player = store.view(key);
store.bind(player,key);
const rename = fs.renameSync;
function terminate() {
  fs.writeSync(1,"reached interruption boundary");
  process.kill(process.pid,"SIGKILL");
}
fs.renameSync = (source,destination) => {
  if (destination === file && boundary === "before") terminate();
  rename(source,destination);
  if (destination === file && boundary === "after") terminate();
};
syncBuiltinESMExports();
player.sessionTotalXp += 120;
player.fallbucks += 100;
player.crowns += 1;
store.capture([player],{id,family:"planetfall",career:[{player,won:true,repairs:5}]});
throw new Error("Interruption boundary was not reached.");
