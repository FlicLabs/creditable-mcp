#!/usr/bin/env node
import { constants as fs, closeSync, fstatSync, openSync, readFileSync, readSync, realpathSync } from "node:fs";
import { basename, isAbsolute, relative, resolve, sep } from "node:path";
import { EXAMPLE, LIMITS, ecosystem, inspect } from "./match.mjs";

const help = "From the appropriate project root, run\n  node /path/to/scan.mjs [--json] [--include-dev] package.json api/requirements.txt\n  node /path/to/scan.mjs --demo\nUse explicit paths inside this directory. No dependencies or network needed.";
function readInput(name,i) {
  const n=i+1, label=basename(name);
  if (!ecosystem(label)) throw new Error("Use package.json or requirements*.txt for input "+n+".");
  const root=realpathSync(process.cwd());
  const local=resolve(root,name);
  const rel=relative(root,local);
  const invalid=()=>new Error("Input "+n+" must be a regular file inside the current project. Links are excluded.");
  if (isAbsolute(rel) || rel===".." || rel.startsWith(".."+sep) || rel.split(sep).some(p=>["node_modules",".git",".venv"].includes(p)))
    throw invalid();
  let fd;
  try {
    if (realpathSync(local)!==local) throw invalid();
    fd = openSync(local,fs.O_RDONLY | (fs.O_NOFOLLOW||0) | (fs.O_NONBLOCK||0));
    const stat=fstatSync(fd);
    if (!stat.isFile() || stat.nlink!==1) throw invalid();
    if (stat.size>LIMITS.bytes) throw new Error("oversize");
    const buffer=Buffer.alloc(stat.size+1);
    let count=0;
    for(;;) {
      const size=readSync(fd,buffer,count,buffer.length-count,null);
      if (size===0) break;
      count+=size;
      if (count>stat.size) throw invalid();
    }
    if (count!==stat.size) throw invalid();
    return { name:label, text:new TextDecoder("utf8",{fatal:true}).decode(buffer.subarray(0,count)) };
  } catch (err) {
    if (err.message==="oversize") throw new Error("Input "+n+" exceeds 512 KiB.");
    throw new Error("Could not read input "+n+". Use regular UTF-8 files inside this directory, without links.");
  } finally { if (fd!==undefined) closeSync(fd); }
}
function report(r) {
  const lines=["Startup program review · "+r.reviewed,r.scope,""];
  for(const s of r.inputs) lines.push("Input "+s.file+" ("+s.kind+") · "+s.matched+" of "+s.inspected+" declarations matched, "+s.devSkipped+" development and "+s.skipped+" unsupported entries skipped.");
  lines.push("",r.matches.length+" provider programs to check");
  for (const x of r.matches) {
    lines.push("",x.program+" · "+x.access,
      "  "+x.evidence.map(e=>e.name+" (input "+e.file+", "+e.section+")").join(", "),
      "  "+x.verify,"  "+x.check+". "+x.terms,"  "+x.url);
  }
  lines.push("","Check the provider’s current terms. Confirm actual usage, prior benefits, expiry and renewal costs before budgeting.");
  return lines.join("\n");
}
function main(args) {
  if (args.includes("--help") || args.includes("-h")) { console.log(help);return; }
  const names=args.filter(s=>!s.startsWith("-"));
  const flags=args.filter(s=>s.startsWith("-"));
  if(flags.some(s=>!["--json","--include-dev","--demo"].includes(s)) ||
    (flags.includes("--demo") ? names.length!==0 : names.length===0 || names.length>LIMITS.files)) throw new Error(help);
  let catalog;
  try { catalog=JSON.parse(readFileSync(new URL("../references/programs.json",import.meta.url),"utf8")); }
  catch { throw new Error("Could not load the bundled program catalog."); }
  let total=0;
  const files=flags.includes("--demo") ? EXAMPLE : names.map((p,i)=>{
    const file=readInput(p,i);
    total+=Buffer.byteLength(file.text);
    if (total>LIMITS.total) throw new Error("The selected files exceed 2 MiB together.");
    return file;
  });
  const r=inspect(files,catalog,{includeDev:flags.includes("--include-dev")});
  console.log(flags.includes("--json") ? JSON.stringify(r,null,2) : report(r));
}
try { main(process.argv.slice(2)); }
catch(err) { console.error(err.message); process.exitCode=2; }
