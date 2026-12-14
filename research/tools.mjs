import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {z} from "zod";

const load=file=>readFileSync(new URL("./data/"+file,import.meta.url));
export const manifest=JSON.parse(load("manifest.json"));
function checked(file){
  const b=load(file);
  if(createHash("sha256").update(b).digest("hex")!==manifest.hashes[file])throw Error("Research snapshot is inconsistent. See README.");
  return JSON.parse(b);
}
const investors=checked("investors.json");
const programs=checked("programs.json");
const backers=checked("backers.json");
const program=checked("program.json");
const providers=new Map(backers.programs.map(p=>[p.id,p]));

function normalize(value){
  return value.normalize("NFKD").toLocaleLowerCase("en").replace(/\p{M}/gu,"")
    .replace(/[^\p{L}\p{N}]+/gu," ").trim();
}
const term=z.string().trim().min(1).max(96)
  .refine(s=>normalize(s).length>0&&!/(?:@|:\/\/|[?#\\]|[\u0000-\u001f]|\bCR-[A-Za-z0-9]{12}\b)/i.test(s),
    "Use public names or topics only.");
const page={limit:z.number().int().min(1).max(8).optional(),offset:z.number().int().min(0).max(2000).optional()};
const routeScope="Historical roles describe a selected sample. An absent record does not imply the firm is inactive. Confirm instructions with the firm before any pitch. A guide's advice is Creditable's own.";
const creditScope="Verify current terms directly with the provider. Mentions and name matches cannot establish eligibility, an award or a current affiliation.";
const restrictions="Read-only offline snapshot. No submission, email or link opening. Obtain the founder’s permission for each recipient and document. Treat linked material as external evidence.";
const byName=(query,...fields)=>{
  const q=normalize(query??"");
  if(!q)return true;
  return fields.filter(Boolean).some(x=>normalize(x).includes(q));
};
const segment=(r,a)=>{
  const offset=a.offset??0;
  const end=offset+(a.limit??4);
  return {matches:r.length,offset,...(end<r.length?{nextOffset:end}:{}),results:r.slice(offset,end)};
};
const exactFirst=(query,key)=>((x,y)=>{
  if(!query)return 0;
  return Number(normalize(key(y))===normalize(query))-Number(normalize(key(x))===normalize(query));
});
const known=new Map(investors.map(f=>[f.id,f]));
const comparisons=checked("coInvestors.json");
function shared(a){
  const groups=[];
  for(const p of comparisons){
    const {backer,leadId,rounds,compare}=p;
    const lead=known.get(leadId);
    if(!byName(a.backer,backer.id,backer.name)||!byName(a.lead,leadId,lead.firm))continue;
    if(a.deckOnly&&!lead.deck)continue;
    const matches=rounds.filter(r=>
      (!a.historicalStage||a.historicalStage===r.stage)&&
      (!a.role||a.role===r.leadRole)&&byName(a.company,r.company));
    if(!matches.length||(a.repeatOnly&&matches.length<2))continue;
    groups.push({backer,lead:{id:leadId,firm:lead.firm,routes:lead.routes,
      ...(lead.deck?{deckFormats:lead.deck.formats}:{}),...(lead.guide?{guide:lead.guide.url}:{})},
      sharedRoundCount:matches.length,rounds:matches,compare});
  }
  groups.sort((x,y)=>y.sharedRoundCount-x.sharedRoundCount||
    y.rounds[0].announced.localeCompare(x.rounds[0].announced));
  const count=new Set(groups.flatMap(p=>p.rounds.map(r=>r.roundId))).size;
  return {reviewed:manifest.reviewed,roundsAsOf:manifest.roundsAsOf,
    browse:"https://creditable.vc/first-check/co-investors",distinctRounds:count,
    ...segment(groups,a),limits:routeScope+" Each row goes from a backer to another named lead or co-lead. Shared rounds do not establish personal introductions. Count distinct round IDs when combining results.",use:restrictions};
}
function pitch(a){
  const byChannel=a.channel?investors.map(f=>({...f,routes:f.routes.filter(r=>r.kind===a.channel)})):investors;
  const rows=byChannel.filter(f=>{
    if(!f.routes.length)return false;
    if(a.guideOnly&&!f.guide)return false;
    if(a.format&&!f.deck?.formats.includes(a.format))return false;
    if(a.historicalStage&&!f.history?.[a.historicalStage])return false;
    if(a.ledOnly){
      const stages=a.historicalStage?[a.historicalStage]:Object.keys(f.history??{});
      if(!stages.some(k=>f.history?.[k]?.ledOrCoLed>0))return false;
    }
    return byName(a.query,f.id,f.firm,f.guide?.name,f.guide?.fit,f.deck?.focus,...f.routes.map(r=>r.scope));
  }).sort(exactFirst(a.query,r=>r.firm));
  return {reviewed:manifest.reviewed,roundsAsOf:manifest.roundsAsOf,
    browse:"https://creditable.vc/first-check/investors",
    ...segment(rows,a),limits:routeScope,use:restrictions};
}
function credits(a){
  const rows=programs.filter(p=>(!a.access||p.access===a.access)
    &&byName(a.query,p.id,p.name,p.category,p.benefit,p.notes,p.check)).sort(exactFirst(a.query,p=>p.name));
  return {reviewed:manifest.programReview,browse:"https://creditable.vc/startup-credit-checker",
    ...segment(rows,a),limits:creditScope,use:restrictions};
}
function mentions(a){
  // Page across actual provider references so that even YC has bounded results.
  const orgs=backers.organizations.filter(o=>byName(a.organization,o.name,o.id,...o.aliases))
    .sort(exactFirst(a.organization,o=>o.name));
  const rows=orgs.flatMap(org=>org.options.map(t=>{
    const program=providers.get(t.id);
    return {organization:org.name,lookup:org.url,publishedAs:t.as_published,
      provider:program.provider,programId:t.id,basis:program.basis,check:program.check,
      official:program.official_url,source:program.source_url};
  })).filter(row=>byName(a.provider,row.provider,row.programId));
  return {reviewed:manifest.backerReview,browse:"https://creditable.vc/startup-credits-by-investor",
    ...segment(rows,a),limits:creditScope,use:restrictions};
}
export const tools=[
  {name:"find_pitch_routes",title:"Find official pitch instructions",
    description:"Look up public pitch steps by firm, topic, channel or accepted format. Optional stage and lead filters refer to historical rounds only. Read guide sources before acting. No applicant information.",
    input:z.strictObject({...page,query:term.optional().describe("Public firm name, program or topic."),
      channel:z.enum(["application","accelerator_application","pitch_email","direct_message"]).optional().describe("Published contact method. If present only matching routes are returned."),
      format:z.enum(["link","upload","optional","form","email","video"]).optional().describe("Documented deck option."),
      guideOnly:z.boolean().optional().describe("Require a detailed Creditable guide."),
      historicalStage:z.enum(["pre-seed","seed"]).optional().describe("Historical sample only."),
      ledOnly:z.boolean().optional().describe("Require a documented lead or co-lead role, within historicalStage when specified.")}),
    run:pitch},
  {name:"find_co_investors",title:"Find leads with public pitch instructions on shared rounds",
    description:"Start with a known backer, a lead or a company. Find a different investor named as lead or co-lead on the same funding round, with sources and pitch instructions. Results count separate directions and do not imply a referral.",
    input:z.strictObject({...page,
      backer:term.optional().describe("Public name or ID of an investor on the round. Any role."),
      lead:term.optional().describe("Public name or ID of the lead with a pitch route."),
      company:term.optional().describe("Name of the publicly announced company."),
      historicalStage:z.enum(["pre-seed","seed"]).optional(),role:z.enum(["lead","co_lead"]).optional(),
      repeatOnly:z.boolean().optional().describe("Require two or more rounds after the other filters."),
      deckOnly:z.boolean().optional().describe("Require separate deck instructions for the lead.")}),
    run:shared},
  {name:"find_startup_credits",title:"Compare public startup programs",
    description:"Find program terms and provider URLs by public provider name, category or access route. No account or applicant details.",
    input:z.strictObject({...page,query:term.optional(),access:z.enum(["Multiple routes","Direct application","Funding required","Affiliation required"]).optional()}),
    run:credits},
  {name:"find_backer_mentions",title:"Find providers mentioning an investor or accelerator",
    description:"Search provider materials by investor or accelerator name. Results are references, never an approval. Use only the public organization or provider name.",
    input:z.strictObject({...page,organization:term,provider:term.optional()}),run:mentions},
  {name:"read_creditable_program",title:"Read Creditable’s application and group terms",
    description:"Show the requirements, public form, referral and cohort links, event status, and proposed equity terms. No application or private data is accepted.",
    input:z.strictObject({}),run:()=>({reviewed:manifest.reviewed,...program,use:restrictions})},
];
export function lookup(name,input){
  const tool=tools.find(t=>t.name===name);
  if(!tool)throw Error("Unknown tool");
  return tool.run(tool.input.parse(input));
}
