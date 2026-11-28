import {createHash, randomUUID} from "node:crypto";
import {closeSync, constants, copyFileSync, fsyncSync, mkdirSync, openSync, readFileSync, renameSync, writeFileSync} from "node:fs";
import {dirname, isAbsolute} from "node:path";
import {CAREER_FAMILIES, DEFAULT_COSMETICS} from "@planetfall/shared";
import type {ProfileDocument} from "./profile-database.js";

const format = "planetfall-offline";
export const settlementUuid = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
const digest = (document:unknown) => createHash("sha256").update(JSON.stringify(document)).digest("hex");
const object = (value:unknown):value is Record<string,unknown> => value !== null && typeof value === "object" && !Array.isArray(value);
const amount = (value:unknown):value is number => typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
const text = (value:unknown):value is string => typeof value === "string" && value.length > 0;
const timestamp = (value:unknown) => text(value) && Number.isFinite(Date.parse(value)) && new Date(value).toISOString() === value;
const strings = (value:unknown):value is string[] => Array.isArray(value) && value.every(text) && new Set(value).size === value.length;
const only = (record:Record<string,unknown>, fields:readonly string[]) => Object.keys(record).every(key => fields.includes(key));

class UnsupportedVersion extends Error {
  constructor() { super("Unsupported offline save version. The save and its backup have been preserved."); }
}

function validCareer(career:unknown):boolean {
  if (!object(career)) return false;
  if (typeof career.version === "number" && career.version > 1) throw new UnsupportedVersion();
  if (career.version !== 1 || !timestamp(career.trackedSince) || !object(career.achievements) ||
      !Object.values(career.achievements).every(timestamp) || !object(career.families)) return false;
  const families = career.families;
  const counters = ["completions","wins","eliminations","qualifications","repairs","scrap","waves"];
  return only(families, CAREER_FAMILIES) && CAREER_FAMILIES.every(family => {
    const counts = families[family];
    return object(counts) && counters.every(stat => amount(counts[stat])) && amount(counts.wins) &&
      amount(counts.completions) && counts.wins <= counts.completions;
  });
}

function validProfile(p:unknown):boolean {
  const fields = ["fallbucks","crowns","sessionTotalXp","sessionLevel","sessionXp","ownedCosmetics","equippedCosmetics","unlockedPassRewards","career","lobbyBadge"];
  if (!object(p) || !only(p, fields) || ![p.fallbucks,p.crowns,p.sessionTotalXp,p.sessionXp].every(amount) ||
      !amount(p.sessionLevel) || p.sessionLevel < 1 || !strings(p.ownedCosmetics) || !strings(p.unlockedPassRewards) ||
      !p.unlockedPassRewards.includes("default") || !object(p.equippedCosmetics)) return false;
  const equipped = p.equippedCosmetics, owned = p.ownedCosmetics;
  return only(equipped, Object.keys(DEFAULT_COSMETICS)) && ["suit","trail","victory","planet"].every(key => text(equipped[key])) &&
    Object.values(equipped).every(id => text(id) && (id === "default" || owned.includes(id))) &&
    (p.lobbyBadge === undefined || text(p.lobbyBadge)) && (p.career === undefined || validCareer(p.career));
}

function validDocument(doc:unknown):doc is ProfileDocument {
  if (!object(doc)) return false;
  if (typeof doc.version === "number" && doc.version > 1) throw new UnsupportedVersion();
  return doc.version === 1 && only(doc, ["version","profiles","careerReceipts"]) && object(doc.profiles) &&
    Object.entries(doc.profiles).every(([key,p]) => /^[a-f0-9]{64}$/.test(key) && validProfile(p)) &&
    (doc.careerReceipts === undefined || strings(doc.careerReceipts) && doc.careerReceipts.every(id => settlementUuid.test(id)));
}

type Candidate = {state:"missing"|"damaged"} | {state:"valid"; raw:string; document:ProfileDocument};
function readCandidate(file:string):Candidate {
  let raw:string;
  try { raw = readFileSync(file,"utf8"); }
  catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return {state:"missing"};
    throw error;
  }
  let envelope:unknown;
  try { envelope = JSON.parse(raw); } catch { return {state:"damaged"}; }
  if (object(envelope) && envelope.format === format) {
    if (typeof envelope.version === "number" && envelope.version > 1) throw new UnsupportedVersion();
    if (envelope.version === 1 && object(envelope.document) && envelope.sha256 === digest(envelope.document) &&
        validDocument(envelope.document)) return {state:"valid", raw, document:envelope.document};
  }
  return {state:"damaged"};
}

/** The desktop single-instance lock and joined worker lifecycle supply one writer.
 * Both files are replaced on the same volume, after flushing the complete bytes. */
function replace(file:string, raw:string):void {
  const temporary = file + ".tmp";
  const fd = openSync(temporary,"w",0o600);
  try { writeFileSync(fd,raw); fsyncSync(fd); } finally { closeSync(fd); }
  renameSync(temporary,file);
  if (process.platform !== "win32") {
    const directory = openSync(dirname(file),"r");
    try { fsyncSync(directory); } finally { closeSync(directory); }
  }
}

export class OfflineProfileFile {
  readonly initial?:ProfileDocument;
  readonly recovered:boolean;
  private lastGood?:string;

  constructor(private readonly file:string) {
    if (!isAbsolute(file)) throw new Error("An absolute offline save path is required.");
    const primary = readCandidate(file);
    this.recovered = primary.state !== "valid" && this.restoreBackup(primary.state === "damaged");
    const current = this.recovered ? readCandidate(file) : primary;
    if (current.state === "valid") {
      this.initial = current.document;
      this.lastGood = current.raw;
    }
  }

  private restoreBackup(damaged:boolean):boolean {
    const backup = readCandidate(this.file + ".bak");
    if (backup.state === "missing" && !damaged) return false;
    if (backup.state !== "valid") throw new Error("No valid offline save could be read. Existing files have been preserved.");
    if (damaged) copyFileSync(this.file,this.file + ".corrupt-" + randomUUID(),constants.COPYFILE_EXCL);
    replace(this.file,backup.raw);
    return true;
  }

  write(document:ProfileDocument):void {
    if (!validDocument(document)) throw new Error("Invalid offline progression. The previous save has been preserved.");
    const raw = JSON.stringify({format,version:1,sha256:digest(document),document});
    mkdirSync(dirname(this.file),{recursive:true});
    replace(this.file + ".bak",this.lastGood ?? raw);
    replace(this.file,raw);
    this.lastGood = raw;
  }
}
