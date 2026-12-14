import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync, symlinkSync, linkSync, rmSync} from "node:fs";
import {spawnSync} from "node:child_process";
import {fileURLToPath} from "node:url";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {EXAMPLE,LIMITS,inspect} from "./skills/stack-credits/scripts/match.mjs";

const catalog=JSON.parse(readFileSync(new URL("./skills/stack-credits/references/programs.json",import.meta.url)));
const script=fileURLToPath(new URL("./skills/stack-credits/scripts/scan.mjs",import.meta.url));
const npm=(dependencies,other={})=>({name:"package.json",text:JSON.stringify({dependencies,...other})});
const pypi=(text,name="requirements.txt")=>({name,text});
const run=(inputs,dev=false)=>inspect(inputs,catalog,{includeDev:dev});
const ids=report=>report.matches.map(m=>m.id).sort();
function fixture(t) {
  const root=mkdtempSync(join(tmpdir(),"local-credit-demo-"));
  t.after(()=>rmSync(root,{recursive:true,force:true}));
  const cwd=join(root,"project");
  mkdirSync(cwd);
  function execute(...args) {
    return spawnSync(process.execPath,[script,...args],{cwd,encoding:"utf8",timeout:5000,env:{}});
  }
  return {root,cwd,execute};
}

test("every name has one program, an official source and a billing check",()=>{
  assert.deepEqual(catalog.counts,{programs:48,npm:166,pypi:84});
  assert.equal(catalog.programs.length,catalog.counts.programs);
  for (const lang of ["npm","pypi"]) {
    const names=catalog.programs.flatMap(p=>p[lang]);
    assert.equal(new Set(names).size,catalog.counts[lang]);
    for(const p of catalog.programs) {
      const link=new URL(p.official_url);
      assert.equal(link.protocol,"https:");
      assert.equal(link.search,"");
      assert(!link.hostname.endsWith("creditable.vc"));
      assert(p.verify_billing.length>20 && p.check && p.access && p.terms);
      for(const n of p[lang]) assert.deepEqual(ids(run([lang==="npm"?npm({[n]:"*"}):pypi(n)])),[p.id]);
    }
  }
});

test("demo combines two Sentry declarations and treats dev as opt-in",()=>{
  const r=run(EXAMPLE);
  assert.deepEqual(ids(r),["aws","openai","posthog","sentry","supabase"]);
  assert.equal(r.matches[0].access,"Direct application");
  assert.equal(r.matches.find(m=>m.id==="sentry").evidence.length,2);
  assert.equal(r.inputs[0].devSkipped,1);
  assert.equal(r.inputs.reduce((s,t)=>s+t.matched,0),6);
  assert.deepEqual(ids(run(EXAMPLE,true)),["aws","cloudflare","openai","posthog","sentry","supabase"]);
});

test("npm aliases follow the target, avoiding registry name lookalikes",()=>{
  const r=run([npm({"local-name":"npm:@aws-sdk/client-s3@^3","openai":"npm:unrelated@1",
    "@openai/bogus":"*","posthog-js":"workspace:*","sentry":"v1","mongodb":"file:../mongodb",
    "clerk":"https://example.invalid","@sentry/node":"git+ssh://example.invalid/user/project","next":"16","vercel":false,
    "aws-sdk/clients":"1"},{peerDependencies:{"@supabase/ssr":"^0.7.0"},optionalDependencies:{"pinecone":"*","@sentry/node":"^8 || ^9"}})]);
  assert.deepEqual(ids(r),["aws","sentry","supabase"]);
  assert.equal(r.inputs[0].skipped,6);
  assert.equal(r.matches.find(m=>m.id==="supabase").evidence[0].section,"peerDependencies");
  assert(!JSON.stringify(r).includes("local-name"));
});

test("Python normalizes names, distinguishes markers and skips directives, direct references and paths",()=>{
  const r=run([pypi("\uFEFF# dependency list\r\nSentry_SDK[Flask] ~= 2.4 ; python_version >= '3.11'\npython.gitlab==4.0\nboto3==1.4  # comment\n-r other.txt\n--index-url https://internal.invalid/\nopenai @ https://user:secret@example.invalid/source\ngit+ssh://example.invalid/tree\n-e .\n./sentry-sdk\nazure_storage_blob>=12,<13\nunkey==1\nopenai-internal\n../langfuse"),pypi("openai","requirements-dev.txt")]);
  assert.deepEqual(ids(r),["aws","gitlab","microsoft","sentry"]);
  assert.equal(r.matches.find(m=>m.id==="sentry").evidence[0].section,"conditional");
  assert.equal(r.inputs[1].devSkipped,1);
  assert(!JSON.stringify(r).includes("secret"));
  assert.deepEqual(ids(run([pypi("openai","requirements-test.txt")],true)),["openai"]);
});

test("multiline includes are never followed and duplicate evidence is deduplicated",()=>{
  const r=run([pypi("-r \\\nopenai\nboto3==1 --hash=sha256:00 \\\n  --hash=sha256:01\nboto3==2 # pinned\nboto3")]);
  assert.deepEqual(ids(r),["aws"]);
  assert.equal(r.matches[0].evidence.length,1);
  assert.equal(r.inputs[0].matched,3);
});

test("empty and unsupported content cannot manufacture an entitlement",()=>{
  assert.deepEqual(run([npm({next:"*",react:"*","@aws-sdk/does-not-exist":"4"}),pypi("unkey\nopenai-extra")]).matches,[]);
  assert.throws(()=>run([]),/Choose/);
  for(const text of ["not JSON","null","[]",'{"peerDependencies":[]}',"{}\\0".replace("\\0","\0")])
    assert.throws(()=>run([{name:"package.json",text}]),/File 1/);
  assert.throws(()=>run([pypi("abc","credentials.txt")]),/File 1/);
  assert.throws(()=>run([pypi("€".repeat(200000))]),/512 KiB/);
  assert.throws(()=>run(Array(25).fill(npm({}))),/Choose/);
  assert.throws(()=>run(Array(5).fill(pypi("a".repeat(LIMITS.bytes)))),/2 MiB/);
});

test("CLI reads only nominated files and never returns unmatched data or invokes a script",t=>{
  const {cwd,execute}=fixture(t);
  writeFileSync(join(cwd,"package.json"),npm({openai:"^7.155.111","private-example":"file:private-company"},{name:"secret-directory",scripts:{prepare:"touch probe"}}).text);
  writeFileSync(join(cwd,"requirements.txt"),"-r other.txt\nsentry-sdk\n");
  writeFileSync(join(cwd,"other.txt"),"boto3\n");
  const r=execute("--json","package.json","requirements.txt");
  assert.equal(r.status,0,r.stderr);
  assert.deepEqual(ids(JSON.parse(r.stdout)),["openai","sentry"]);
  assert.doesNotMatch(r.stdout,/7\.155\.111|private-example|secret-directory|private-company|probe|other\.txt/);
  assert.equal(existsSync(join(cwd,"probe")),false);
  assert.equal(execute("--json").status,2);
  assert.equal(execute("--demo","package.json").status,2);
  assert.equal(execute("--unknown").status,2);
  assert.equal(execute("--demo").status,0);
});

test("CLI rejects indirect reads, symlinks, invalid encoding and input names without exposing paths",t=>{
  const {cwd,root,execute}=fixture(t);
  writeFileSync(join(root,"package.json"),npm({openai:"*"}).text);
  mkdirSync(join(cwd,"sensitive"));
  writeFileSync(join(cwd,"sensitive","package.json"),Buffer.from([0xff,0xfe]));
  writeFileSync(join(cwd,"requirements.txt"),"a".repeat(LIMITS.bytes+1));
  symlinkSync(join(root,"package.json"),join(cwd,"package.json"));
  linkSync(join(root,"package.json"),join(cwd,"requirements-a.txt"));
  for(const input of ["../package.json","package.json","sensitive/package.json","requirements.txt","requirements-a.txt",".env","node_modules/x/package.json"]){
    const r=execute("--json",input);
    assert.equal(r.status,2);
    assert.equal(r.stdout,"");
    assert.doesNotMatch(r.stderr,/sensitive|\/\w|\.env|node_modules/);
  }
});

test("the packaged skill has no hosted endpoint, submit command or credentials",()=>{
  const base=new URL("./skills/stack-credits/",import.meta.url);
  const skill=readFileSync(new URL("SKILL.md",base),"utf8");
  assert.match(skill,/name: stack-credits/);
  for (const name of ["scripts/scan.mjs","scripts/match.mjs","SKILL.md"]) {
    const s=readFileSync(new URL(name,base),"utf8");
    assert.doesNotMatch(s,/https?:\/\/creditable\.vc\/(?:apply|mcp)|child_process|node:(?:http|https|net|tls|dns)|fetch\(|process\.env/);
  }
});
