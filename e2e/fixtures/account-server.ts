import {readFileSync} from "node:fs";
import {PGlite} from "@electric-sql/pglite";
import {createPlanetfallServer} from "../../server/src/app.js";
import {GameRoom} from "../../server/src/game-room.js";
import {migrateProfileSchema} from "../../server/src/profile-migrations.js";
import type {ProfileDatabaseConnection} from "../../server/src/profile-connection.js";
import {FixtureAccountProvider} from "./account-provider.js";

const database = new PGlite();
await database.waitReady;
const provider = new FixtureAccountProvider();
const connection:ProfileDatabaseConnection={
  query:(sql,values)=>database.query(sql,values),
  transaction:run=>database.transaction(tx=>run((sql,values)=>tx.query(sql,values))),
  end:()=>database.close(),
};
await migrateProfileSchema(connection);
await database.exec(readFileSync(new URL("../../docs/SOCIAL_LOCAL_UP.sql",import.meta.url),"utf8"));
process.env.PLANETFALL_LOCAL_SOCIAL="1";
const origin="http://127.0.0.1:25173";
const server = await createPlanetfallServer({host:"127.0.0.1",nodeEnv:"test",clientOrigins:[origin],testAccounts:{provider,
  origin,connection,
}});
// This runner is used only by Playwright, and is outside the production build.
server.app.post("/__test/revoke",(req,res)=>{
  provider.sessions.delete(provider.credential(req.get("cookie")??""));
  res.status(204).end();
});
await server.listen();
// The production clock and reward path still resolve placement, XP and currency.
// Bound overtime in this fixture so a draw takes the same path as a decisive round.
setInterval(()=>{
  const deadline=Date.now()+1500;
  for(const room of server.manager.rooms.values()) {
    if(room instanceof GameRoom&&room.phase==="overtime"&&room.overtimeEndsAt&&room.overtimeEndsAt>deadline)
      room.overtimeEndsAt=room.matchEndsAt=deadline;
  }
},100).unref();
