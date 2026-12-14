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
  assert.equal(rows.length,195);assert.equal(new Set(rows.map(t=>t.id)).size,rows.length);
  assert.equal(rows.flatMap(t=>t.routes).length,196);
  assert.equal(rows.find(t=>t.id==="octopus-ventures").routes.length,2);
  assert.equal(rows.filter(r=>r.deck).length,106);
  assert.equal(rows.filter(r=>r.guide).length,46);
  assert.equal(all("find_startup_credits").length,61);
  assert.equal(pitch({offset:2000}).results.length,0);
  assert.equal(pitch({query:"not-a-real-investor-xyz"}).matches,0);
  assert.equal(manifest.counts.organizationProgramPairs,1206);
});
test("historical evidence and submission restrictions stay distinct",()=>{
  assert.equal(pitch({ledOnly:true}).matches,119);
  assert.equal(pitch({ledOnly:true,historicalStage:"pre-seed"}).matches,85);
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
  assert.equal(emails.length,39);
  for(const e of emails)assert.equal(e.open,e.source);
});
test("published channels are exhaustive, paginated and independent of file format",()=>{
  const seen=new Set();
  for(const [channel,count] of Object.entries({application:144,accelerator_application:12,pitch_email:39,direct_message:1})){
    const rows=all("find_pitch_routes",{channel});
    assert.equal(rows.flatMap(f=>f.routes).length,count);
    for(const r of rows){
      assert(r.routes.length);
      for(const t of r.routes){
        assert.equal(t.kind,channel);
        seen.add([r.id,t.channel,t.open].join("|"));
      }
    }
  }
  assert.equal(seen.size,manifest.counts.routes);
  const dm=pitch({channel:"direct_message",guideOnly:true}).results[0];
  assert.equal(dm.id,"boldstart-ventures");
  assert.equal(dm.routes[0].via,"direct message instructions");
  assert.equal(dm.routes[0].open,dm.guide.sources[0]);
  assert.equal(pitch({channel:"direct_message",format:"link"}).matches,0);
  assert.equal(pitch({channel:"application",query:"Octopus Ventures"}).results[0].routes.length,2);
  assert.equal(pitch({channel:"pitch_email",query:"Octopus Ventures"}).matches,0);
  assert.throws(()=>pitch({channel:"phone"}));
});
test("guide and deck dates describe each individual source",()=>{
  assert.equal(pitch({query:"Seedcamp"}).results[0].guide.checked,"2026-12-13");
  const f=pitch({channel:"application",query:"Emergence Capital",format:"upload"}).results[0];
  assert.equal(f.guide.checked,"2026-12-14");
  assert.equal(f.deck.checked,"2026-12-14");
  assert.equal(f.deck.file.maxMB,10);
  assert(f.deck.formats.includes("link"));
  const checked=all("find_pitch_routes").filter(f=>f.deck);
  assert(checked.every(f=>/^2026-12-1[34]$/.test(f.deck.checked)));
  assert.equal(checked.filter(f=>f.deck.criteria).length,27);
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
test("official SDK client reaches all five tools over stdio with networking blocked",{timeout:18000},async()=>{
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
      ["find_pitch_routes",{query:"Seedcamp"}],["find_pitch_routes",{channel:"direct_message"}],["find_startup_credits",{query:"AWS"}],
      ["find_backer_mentions",{organization:"Antler",limit:2}],
      ["find_co_investors",{backer:"Kima Ventures",repeatOnly:true}],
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

const shared=input=>lookup("find_co_investors",input);
test("shared funding rounds retain verified evidence, separate roles and pitch routes across all pages",()=>{
  const response=shared({});
  const pairs=all("find_co_investors");
  assert.equal(pairs.length,594);assert.equal(response.distinctRounds,252);
  assert.equal(new Set(pairs.map(t=>t.backer.id)).size,468);
  assert.equal(new Set(pairs.map(t=>t.lead.id)).size,109);
  assert.equal(new Set(pairs.map(t=>t.backer.id+"/"+t.lead.id)).size,pairs.length);
  const leads=new Map(all("find_pitch_routes").map(f=>[f.id,f]));
  let n=0;
  for(const pair of pairs){
    assert.notEqual(pair.backer.id,pair.lead.id);
    assert.equal(pair.sharedRoundCount,pair.rounds.length);
    assert.equal(pair.rounds.length,new Set(pair.rounds.map(t=>t.roundId)).size);
    assert.deepEqual(leads.get(pair.lead.id).routes,pair.lead.routes);
    for(const r of pair.rounds){
      assert(["lead","co_lead"].includes(r.leadRole));
      assert(r.roundId);assert(r.company);
      for(const k of ["stageSource","original","leadSource","backerSource","detail"])assert.equal(new URL(r[k]).protocol,"https:");
      n++;
    }
  }
  assert.equal(n,623);assert.equal(response.matches,manifest.counts.coInvestorPairs);
  assert.equal(n,manifest.counts.observations);
  assert.doesNotMatch(JSON.stringify(pairs),/mailto:|\b[\w.+%-]+@[\w.-]+\.[a-z]{2,}\b/i);
  assert(shared({offset:620}).results.length===0);
});
test("a repeat has to survive every filter independently of overall lead history",()=>{
  const result=shared({backer:"Kima Ventures",repeatOnly:true});
  assert.equal(result.matches,1);
  assert.equal(result.results[0].lead.firm,"Seedcamp");
  assert.equal(result.results[0].sharedRoundCount,7);
  assert.equal(shared({backer:"kima-ventures",repeatOnly:true,company:"Plakar"}).matches,0);
  assert.equal(shared({lead:"Seedcamp",backer:"Kima Ventures",company:"plákár"}).results[0].rounds[0].company,"Plakar");
  const repeated=all("find_co_investors",{repeatOnly:true});
  assert.equal(repeated.length,22);
  for(const p of repeated)assert(p.rounds.length>=2);
  const combo=all("find_co_investors",{historicalStage:"pre-seed",role:"co_lead",deckOnly:true});
  assert(combo.length);
  for(const t of combo){
    assert(t.lead.deckFormats.length>0);
    assert(t.rounds.every(r=>r.stage==="pre-seed"&&r.leadRole==="co_lead"));
  }
  const f=shared({company:"Fluencify",lead:"byFounders",backer:"Wave Ventures"}).results[0].rounds[0];
  for(const key of ["leadSource","backerSource"])assert.equal(new URL(f[key]).hostname,"thenextweb.com");
});
test("the co-investor lookup accepts public terms and never accepts a deck, email or application fields",()=>{
  for(const val of [{backer:"a@b.test"},{lead:"https://example.org"},{company:"CR-AABBCCDDEEFF"},
    {role:"named_participant"},{company:"  "},{company:"?secret"},{stage:"pre-seed"},{offset:-1},{repeatOnly:"true"},
    {limit:9},{confirmSubmission:true},{backer:{id:"a"}},{pdf:"file"},{receipt:"CR-AAABBBCCC111"}]){
    assert.throws(()=>shared(val));
  }
  const result=JSON.parse(execFileSync(node,["--import",join(here,"network-block.mjs"),join(here,"search.mjs"),
    "find_co_investors",'{"backer":"Kima Ventures","repeatOnly":true}'],{cwd:join(here,".."),encoding:"utf8"}));
  assert.deepEqual(result,shared({backer:"Kima Ventures",repeatOnly:true}));
});
