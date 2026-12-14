import {test} from "node:test";
import {strict as assert} from "node:assert";
import {execFileSync,spawnSync} from "node:child_process";
import {fileURLToPath} from "node:url";
import {join} from "node:path";
import {readFileSync} from "node:fs";
import {Client} from "@modelcontextprotocol/sdk/client/index.js";
import {StdioClientTransport} from "@modelcontextprotocol/sdk/client/stdio.js";
import {manifest,tools,lookup} from "./tools.mjs";

const here=fileURLToPath(new URL(".",import.meta.url));
const node=process.execPath;
const pitch=input=>lookup("find_pitch_routes",input);
function all(name,args={}){
  let offset=0,output=[];
  for(;;){
    const page=lookup(name,{...args,limit:7,offset});
    assert.equal(page.offset,offset);
    assert(page.results.length<=7);
    output.push(...page.results);
    if(page.nextOffset==null){assert.equal(page.matches,output.length);return output}
    assert(page.nextOffset>offset);
    offset=page.nextOffset;
  }
}
test("all investor and credit pages have stable nonoverlapping pagination",()=>{
  const rows=all("find_pitch_routes");
  assert.equal(rows.length,164);assert.equal(new Set(rows.map(t=>t.id)).size,rows.length);
  assert.equal(rows.flatMap(t=>t.routes).length,165);
  assert.equal(rows.find(t=>t.id==="octopus-ventures").routes.length,2);
  assert.equal(rows.filter(r=>r.deck).length,89);
  assert.equal(rows.filter(r=>r.guide).length,32);
  assert.equal(all("find_startup_credits").length,61);
  assert.equal(pitch({offset:2000}).results.length,0);
  assert.equal(pitch({query:"not-a-real-investor-xyz"}).matches,0);
  assert.equal(manifest.counts.organizationProgramPairs,1206);
});
test("historical evidence and submission restrictions stay distinct",()=>{
  assert.equal(pitch({ledOnly:true}).matches,88);
  assert.equal(pitch({ledOnly:true,historicalStage:"pre-seed"}).matches,70);
  const seedcamp=pitch({query:"Seedcamp",guideOnly:true}).results[0];
  assert.equal(seedcamp.history["pre-seed"].ledOrCoLed,28);
  assert.equal(seedcamp.guide.url,"https://creditable.vc/first-check/investors/seedcamp");
  assert.match(seedcamp.history["pre-seed"].example.roleSource,/^https:\/\//);
  assert.equal(pitch({query:"a16z"}).results[0].guide.name,"a16z speedrun");
  assert.equal(pitch({query:"High-tech grunderfonds"}).results[0].id,"htgf");
  assert.equal(pitch({format:"link",query:"Precursor"}).results[0].id,"precursor-ventures");
  assert.equal(pitch({format:"upload",query:"Precursor"}).matches,0);
  assert.match(pitch({query:"Precursor"}).results[0].guide.prepare,/excludes Google Slides/);
  assert.match(pitch({query:"Accelerace"}).results[0].guide.prepare,/25 MB/);
  assert.equal(pitch({query:"4UVC",ledOnly:true}).matches,0);
  assert.equal(pitch({query:"4UVC"}).matches,1);
});
test("email pitches keep the official source without distributing addresses",()=>{
  const rows=all("find_pitch_routes");
  assert.doesNotMatch(JSON.stringify(rows),/mailto:|[\w.%+-]+@[\w.-]+\.[a-z]{2,}/i);
  const emails=rows.flatMap(r=>r.routes).filter(t=>t.via==="email instructions");
  assert.equal(emails.length,26);
  for(const e of emails)assert.equal(e.open,e.source);
});
test("backer matching preserves the two YC cohorts and treats them as one provider",()=>{
  const found=lookup("find_backer_mentions",{organization:"YC",provider:"plivo"});
  assert.equal(found.matches,1);
  assert.equal(found.results[0].organization,"Y Combinator");
  assert.equal(found.results[0].publishedAs.length,2);
  assert.match(found.limits,/cannot establish eligibility/);
  assert.equal(all("find_backer_mentions",{organization:"Y Combinator"}).length,37);
  const programs=all("find_startup_credits",{access:"Direct application"});
  assert(programs.length&&programs.every(p=>p.access==="Direct application"));
});
test("program exposes a separate public form and describes the actual equity agreement",()=>{
  const p=lookup("read_creditable_program",{});
  assert.equal(p.feeUSD,0);assert.equal(p.apply,"https://creditable.vc/apply");
  assert.equal(p.materialsOptional,true);assert.equal(p.registrationOpen,false);
  assert.match(p.partnership,/7% equity/);assert.equal(p.prize.signed_agreement_required,true);
  assert.equal(p.prize.cash_prize,false);
});
test("reject unknown inputs, reserved references, pasted links and contact information",()=>{
  for(const v of [{query:"person@example.invalid"},{offset:-1},{limit:9},{limit:"4"},{query:" "},{query:"https://example.invalid/"},{query:"CR-ABCDEF123456"},{stage:"seed"},{format:"docx"},{confirmSubmission:true},{query:"x".repeat(97)}]){
    assert.throws(()=>pitch(v));
  }
  for(const name of ["validate_submission","submit_project","constructor","__proto__"])assert.throws(()=>lookup(name,{}));
  assert.throws(()=>lookup("read_creditable_program",{project:"X"}));
  assert.throws(()=>lookup("find_backer_mentions",{}));
});
test("offline checksum verification and one-shot CLI work from another directory",()=>{
  const opts={cwd:join(here,".."),encoding:"utf8"};
  execFileSync(node,[join(here,"snapshot.mjs"),"--check"],opts);
  const entry=join(here,"search.mjs");
  const r=JSON.parse(execFileSync(node,[entry,"find_pitch_routes",'{"query":"Seedcamp"}'],opts));
  assert.equal(r.results[0].firm,"Seedcamp");
  const bad=spawnSync(node,[entry,"read_creditable_program",'{"email":"nobody@example.invalid"}'],opts);
  assert.equal(bad.status,1);assert(!bad.stdout);assert(!bad.stderr.includes("@example.invalid"));
});
test("official SDK client reaches all four tools over stdio with networking blocked",{timeout:18000},async()=>{
  const client=new Client({name:"creditable-local-smoke",version:"1.0.0"});
  const transport=new StdioClientTransport({
    command:node,args:["--import",join(here,"network-block.mjs"),join(here,"server.mjs")],
    cwd:join(here,".."),env:{},stderr:"pipe",
  });
  let diagnostics="";
  transport.stderr?.on("data",chunk=>diagnostics+=chunk.toString());
  try{
    await client.connect(transport);
    const {tools:available}=await client.listTools();
    assert.deepEqual(available.map(t=>t.name).sort(),tools.map(t=>t.name).sort());
    for(const t of available){
      const a=t.annotations;
      assert(a.readOnlyHint&&a.idempotentHint&&!a.destructiveHint&&!a.openWorldHint);
      assert.equal(t.inputSchema.additionalProperties,false);
    }
    for(const [name,input] of [
      ["find_pitch_routes",{query:"Seedcamp"}],["find_startup_credits",{query:"AWS"}],
      ["find_backer_mentions",{organization:"Antler",limit:2}],
      ["read_creditable_program",{}],
    ]){
      const result=await client.callTool({name,arguments:input});
      assert(!result.isError);assert.deepEqual(result.structuredContent,lookup(name,input));
      assert.deepEqual(JSON.parse(result.content[0].text),result.structuredContent);
    }
    for(const [name,input] of [["submit_project",{}],["find_pitch_routes",{confirmSubmission:true}],["read_creditable_program",{applicant:{}}]]){
      const result=await client.callTool({name,arguments:input});
      assert(result.isError);assert(!result.structuredContent);
    }
  }finally{await client.close()}
  assert(!diagnostics.includes("NETWORK BLOCKED"));
});
test("the runtime only imports local snapshots, standard modules, SDK and Zod",()=>{
  for(const name of ["tools.mjs","server.mjs","search.mjs"]){
    const source=readFileSync(join(here,name),"utf8");
    assert.doesNotMatch(source,/\bfetch\s*\(|(?:https?|net|child_process|tls)["']|snapshot\.mjs|writeFile|process\.env/);
  }
});
