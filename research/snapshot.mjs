/**
 * Maintainer-only tool. It is never imported by the MCP server or CLI.
 * No credentials, redirects, applicant data, write tools or third-party requests.
 */
import {readFile,writeFile,mkdir} from "node:fs/promises";
import {createHash} from "node:crypto";
import {strict as assert} from "node:assert";

const dir=new URL("./data/",import.meta.url);
const origin="https://creditable.vc";
const digest=b=>createHash("sha256").update(b).digest("hex");
const render=s=>JSON.stringify(s,null,2)+"\n";
const noAddresses=s=>s?.replace(/[\w.+%-]+@[\w.-]+\.[a-z]{2,}/gi,"its contact address");
async function request(path,body){
  const base=new URL(path,origin);
  if(base.origin!==origin||base.username||base.password||base.hash||base.search)throw Error("Unexpected source");
  const r=await fetch(base,{
    redirect:"error",signal:AbortSignal.timeout(25000),credentials:"omit",
    headers:{"accept":"application/json, text/event-stream","content-type":"application/json"},
    ...(body?{method:"POST",body:JSON.stringify(body)}:{})
  });
  if(r.status!==200||!r.headers.get("content-type")?.includes("application/json"))throw Error("Source check failed for "+base.pathname+": "+r.status);
  const data=await r.text();
  assert(data.length<9000000);
  return JSON.parse(data);
}
function verifyShape(data){
  const {investors,programs,backers}=data;
  const validate=val=>{
    if(typeof val==="string"){
      assert(!/mailto:|[\w.%+-]+@[\w.-]+\.[a-z]{2,}|#group=|[?&](?:key|access_token|token|secret|email|invitation|code)=|[a-z0-9]{48,}:\S+|CR-[A-Z0-9]{12}/i.test(val),"Unexpected contact or credential");
      assert(!/[\u0000-\u0008\u000b-\u001f\u007f]/.test(val),"Control character");
      if(/^(?:[^ :/]+:)?\/\//.test(val)){
        const url=new URL(val);
        assert(url.protocol==="https:"&&!url.username&&!url.password&&!url.port);
      }
    }else if(val&&typeof val==="object")for(const field of Object.values(val))validate(field);
  };
  validate(data);
  for(const list of [investors,programs,backers.organizations,backers.programs]){
    assert(list.length>0);
    assert.equal(list.length,new Set(list.map(x=>x.id)).size);
    for(const x of list)assert(/^[a-z0-9._-]+$/i.test(x.id),x.id);
  }
  for(const i of investors){
    assert(i.routes.length>0&&i.firm);
    for(const r of i.routes)assert(["application","accelerator_application","pitch_email","direct_message"].includes(r.kind)&&r.source.startsWith("https://")&&r.open.startsWith("https://")&&/^\d{4}-\d{2}-\d{2}$/.test(r.checked));
  }
  const ids=new Set(backers.programs.map(t=>t.id));
  for(const org of backers.organizations)for(const q of org.options)assert(ids.has(q.id));
  return {
    investors:investors.length,routes:investors.reduce((n,r)=>n+r.routes.length,0),
    deckInstructions:investors.filter(i=>i.deck).length,guides:investors.filter(i=>i.guide).length,
    programs:programs.length,organizations:backers.organizations.length,providerPrograms:backers.programs.length,
    organizationProgramPairs:backers.organizations.reduce((n,o)=>n+o.options.length,0)
  };
}
async function refresh(){
  const {builder_resources:r,intake,published_offer:offer}=await request("/creditable.json");
  assert(intake.founder_permission_required&&intake.materials_optional&&intake.application_fee_usd===0);
  assert(offer.proposed_equity_percent===7&&offer.funded_ai_plan_usd_per_month===200);
  const sources={
    program:origin+"/creditable.json",routes:origin+"/mcp/discovery",atlas:r.investor_data_json,guides:r.investor_guides_json,
    decks:r.pitch_deck_routes_json,programs:r.startup_credit_programs_json,backers:r.startup_credits_by_investor_json
  };
  const atlas=await request(sources.atlas);
  const {guides,reviewed}=await request(sources.guides);
  const decks=await request(sources.decks);
  const credits=await request(sources.programs);
  const map=await request(sources.backers);
  const rows=[];
  // Fetch each channel directly. Its human-readable label is not a reliable
  // classifier and an email route can lead to instructions on a web page.
  const {result:all}=await request(sources.routes,{jsonrpc:"2.0",method:"tools/call",id:1,
    params:{name:"search_investor_routes",arguments:{view:"routes",limit:1}}});
  assert(all&&!all.isError);
  for(const kind of ["application","accelerator_application","pitch_email","direct_message"]){
    const start=rows.length;
    for(let offset=0;offset<5000;){
      const args={view:"routes",channel:kind,limit:8,offset};
      const call=await request(sources.routes,{jsonrpc:"2.0",method:"tools/call",id:offset+1,
        params:{name:"search_investor_routes",arguments:args}});
      assert(call.result&&!call.result.isError);
      const page=call.result.structuredContent;
      rows.push(...page.results.map(r=>({...r,kind})));
      if(page.nextOffset==null){assert.equal(rows.length-start,page.matches);break}
      assert.equal(page.nextOffset,rows.length-start);assert(page.nextOffset>offset);offset=page.nextOffset;
    }
  }
  assert.equal(rows.length,all.structuredContent.matches);
  assert.equal(rows.length,new Set(rows.map(r=>[r.id,r.channel,r.destination].join("|"))).size);
  assert(rows.length>0&&rows.length<5000);
  const idx=new Map();
  for(const t of rows){
    const {id,firm,kind,channel,source,checked,destination}=t;
    const entry=idx.get(id)??{id,firm,routes:[]};
    const email=kind==="pitch_email";
    const profile=guides.find(g=>g.id===id);
    const open=email||id==="market-one-capital"?(profile?.officialInstructions??source):destination;
    const via={pitch_email:"email instructions",application:"application instructions",accelerator_application:"program instructions",direct_message:"direct message instructions"}[kind];
    const route={kind,channel,via,open,source,checked};
    if(t.scope)route.scope=noAddresses(t.scope);
    entry.routes.push(route);
    idx.set(id,entry);
  }
  for(const {id,firm,routes} of idx.values()){
    const rec=idx.get(id);
    const f=atlas.firms.find(v=>v.id===id);
    if(f){
      assert.equal(f.name,firm);
      rec.history={};
      for(const stage of ["pre-seed","seed"]){
        const records=f.evidence.filter(v=>v.stage===stage);
        const led=records.filter(v=>["lead","co_lead"].includes(v.role));
        const e=led[0]??records[0];
        if(e)rec.history[stage]={count:records.length,ledOrCoLed:led.length,example:{
          company:e.company,announced:e.announced,role:e.role,roleSource:e.source,stageSource:e.stageSource
        }};
      }
      rec.evidence=origin+"/first-check/lead-investors?firmId="+encodeURIComponent(id)+"#results";
    }
    const deck=decks.routes.find(d=>d.id===id);
    if(deck)rec.deck={checked:deck.reviewed??decks.reviewed,...(deck.criteria?{criteria:deck.criteria}:{}),formats:deck.tags,focus:deck.focus,prepare:deck.prepare,source:deck.source,...(deck.file?{file:deck.file}:{})};
    const g=guides.find(t=>t.id===id);
    if(g){
      assert(routes.some(t=>t.open===g.officialInstructions),id);
      rec.guide={name:g.routeName,url:g.guide,fit:g.fit,prepare:g.prepare,advice:g.creditableAdvice,
        sources:[g.officialInstructions,...g.otherSources],checked:g.reviewed??reviewed};
    }
  }
  const investors=[...idx.values()].sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);
  const backers={programs:map.programs,organizations:map.organizations.map(({id,name,aliases,url,options,atlas_name_match})=>({
    id,name,aliases,url,options,...(atlas_name_match?{atlasId:atlas_name_match.id}:{})
  }))};
  const program={
    apply:intake.url,terms:r.perks,cohorts:r.cohorts,hackathons:r.hackathon_interest,
    agentInstructions:intake.agent_instructions,feeUSD:intake.application_fee_usd,
    minimum:intake.minimum,materialsOptional:intake.materials_optional,
    eligibility:"Any stage, sector or geography. Pre-seed and seed founders welcome.",
    partnership:"The optional 7% equity partnership requires a separate signed agreement. It includes a funded $200/month AI plan, private builder network and help with eligible credits. Providers decide awards. No guaranteed cash or credits.",
    groups:"Each founder applies separately. A concrete example of collaboration can help a reviewer understand how the team works. Solo applications are welcome.",
    prize:r.hackathon_prize,registrationOpen:r.hackathon_registration_open,
  };
  const data={investors,programs:credits.programs,backers,program};
  const counts=verifyShape(data);
  assert.equal(counts.guides,guides.length);
  assert.equal(counts.deckInstructions,decks.routes.length);
  assert.equal(counts.organizationProgramPairs,map.counts.relationships);
  const manifest={version:1,reviewed,roundsAsOf:atlas.snapshot,deckReview:decks.reviewed,
    programReview:credits.reviewed,backerReview:map.checked,sources,counts,hashes:{}};
  await mkdir(dir,{recursive:true});
  for(const [key,v] of Object.entries(data)){
    const file=key+".json",buf=render(v);
    manifest.hashes[file]=digest(buf);
    await writeFile(new URL(file,dir),buf);
  }
  await writeFile(new URL("manifest.json",dir),render(manifest));
  console.log(counts);
}
async function verify(){
  const manifest=JSON.parse(await readFile(new URL("manifest.json",dir),"utf8"));
  const data={};
  for(const name of ["investors","programs","backers","program"]){
    const file=name+".json",buf=await readFile(new URL(file,dir));
    assert.equal(digest(buf),manifest.hashes[file],file);
    data[name]=JSON.parse(buf);
  }
  assert.deepEqual(verifyShape(data),manifest.counts);
  console.log("Verified local snapshot",manifest.reviewed,manifest.counts);
}
const [action,...other]=process.argv.slice(2);
if(other.length||!["--check","--refresh"].includes(action))throw Error("Use --check for offline verification or --refresh to read from creditable.vc.");
if(action==="--check")await verify();else await refresh();
