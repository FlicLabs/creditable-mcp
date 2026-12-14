import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {runInNewContext} from "node:vm";
const get=name=>readFileSync(new URL(name,import.meta.url),"utf8");
const html=get("judging.html");
const practice=JSON.parse(get("practice.json"));
const script=html.split("<script>")[1].split("</script>")[0];
// Exercise the actual local scorer and import logic with no browser, modules,
// network or fixture secrets. Keep DOM setup outside this pure-function block.
const functions=script.slice(script.indexOf("const rubric="),script.indexOf("for(const [i,[title,weight,hint]]"));
const {total,roster,merge,rubric,numbered,allocate,duration}=runInNewContext(functions+"\n({total,roster,merge,rubric,numbered,allocate,duration})",
  {tracks:new Map(["task","agent","peer"].map(k=>[k,k]))},{timeout:800,contextCodeGeneration:{strings:false,wasm:false}});
const review=(judge="J01")=>({judge,project:"P01",values:[5,4,3,2,1],conflict:false,note:"A fictional demonstration."});
const one={...practice,reviews:[review()]};
const local=x=>JSON.parse(JSON.stringify(x));
test("the public practice file contains a clean, fictional, two-project roster",()=>{
  assert.deepEqual(practice,{version:1,event:"PRACTICE",track:"agent",projects:["P01","P02"],reviews:[]});
  assert.deepEqual(local(roster(practice)),practice);
  for(const track of ["task","agent","peer"])assert(roster({...practice,track}));
  assert.throws(()=>roster({...practice,email:"unset"}));
  assert.throws(()=>roster({...practice,projects:["P01","P01"]}));
  assert.throws(()=>roster({...practice,projects:["P01","=user"]}));
});
test("the five weights total 100 and the worked score is 70",()=>{
  assert.deepEqual(local(rubric.map(x=>x[1])),[30,25,20,15,10]);
  assert.equal(total(review().values),70);assert.equal(total(Array(5).fill(0)),0);assert.equal(total(Array(5).fill(5)),100);
  for(const invalid of [[1,2],[0,0,1,2,-1],[0,0,1,2,6],[1,1,0,0,2.5],[1,1,0,0,"2"]])
    assert.throws(()=>roster({...practice,reviews:[{...review(),values:invalid}]}));
});
test("the same import counts once, conflicting edits and cross-event imports stop",()=>{
  assert.deepEqual(local(merge(practice,one)),one);
  assert.deepEqual(local(merge(one,one)),one);
  assert.throws(()=>merge(one,{...one,reviews:[{...review(),note:"Changed review text"}]}),/Different versions/);
  assert.throws(()=>merge(one,{...one,track:"task"}),/Different event/);
  assert.throws(()=>merge(one,{...one,event:"OTHER"}),/Different event/);
  assert.throws(()=>merge(one,{...one,projects:["P01"]}),/Rosters differ/);
  assert.equal(one.reviews[0].note,"A fictional demonstration.");
});
test("a recusal has no score or comment, and a fourth score cannot be merged",()=>{
  const recusal={...review("J04"),values:[],note:"",conflict:true};
  const full={...one,reviews:[review(),review("J02"),review("J03"),recusal]};
  assert.deepEqual(local(roster(full)),full);
  assert.throws(()=>merge(full,{...one,reviews:[review("J05")]}),/Three scores/);
  assert.throws(()=>roster({...one,reviews:[{...recusal,note:"Not empty"}]}));
  assert.throws(()=>roster({...one,reviews:[review(),review()]}),/twice/);
});
test("contact notes, links and application references are rejected",()=>{
  for(const note of ["Write to test@example.invalid","Go to https://example.invalid","Ref CR-1234567890AB","Phone 555-123-4567"])
    assert.throws(()=>roster({...one,reviews:[{...review(),note}]}),/Remove contact/);
});
test("the scorecard has no network dependencies or background storage",()=>{
  assert.match(html,/connect-src 'none'/);assert.match(html,/form-action 'none'/);
  assert.match(html,/MIT License/);assert.match(html,/Copyright \(c\) 2026 FlicLabs \/ Creditable/);
  assert.equal((html.match(/<link\b/g)||[]).length,1);
  assert.match(html,/<link rel="icon" href="data:,">/);
  assert.doesNotMatch(html,/<(?:script|iframe|object|img|source)\b[^>]*\b(?:src|href|data)=/i);
  assert.doesNotMatch(script,/fetch\(|sendBeacon|WebSocket|XMLHttpRequest|localStorage|sessionStorage|indexedDB|\.innerHTML\b/);
});

test("a twelve-project panel needs six judge-hours in total, or two per reviewer",()=>{
 const panel=allocate(numbered(12),3,10);
 assert.equal(panel.reviews,36);assert.equal(panel.min,12);assert.equal(panel.max,12);
 assert.equal(duration(panel.parallelMinutes),"2h");assert.equal(duration(panel.totalMinutes),"6h");
 assert.equal(duration(230),"3h 50m");assert.equal(duration(17),"17m");
});
test("all unblocked plans have distinct seats with loads differing by at most one",()=>{
 for(const count of [1,2,3,4,7,12,16,18,33,100,250]){
  for(const judgeCount of [3,4,5,6,9,12,23,50,99,100]){
   const projects=numbered(count),plan=allocate(projects,judgeCount,8);
   assert.equal(plan.assignments.length,judgeCount);
   assert.equal(plan.max,Math.ceil(count*3/judgeCount));
   assert.equal(plan.min,Math.floor(count*3/judgeCount));
   assert.equal(plan.parallelMinutes,plan.max*8);
   for(const p of projects){
    const set=new Set(plan.assignments.filter(x=>x.projects.includes(p)).map(x=>x.judge));
    assert.equal(set.size,3);
   }
  }
 }
});
test("unavailable people never receive the excluded project, even when codes repeat",()=>{
 const projects=["BRAVO","PA77","XY89"];
 const plan=allocate(projects,5,15,"BRAVO J01\nbravo,j01\nPA77 j03\nPA77, J04\nXY89 J03\nXY89 J05");
 assert.deepEqual(local(plan.assignments.filter(x=>x.projects.includes("PA77")).map(x=>x.judge)),["J01","J02","J05"]);
 assert.deepEqual(local(plan.assignments.filter(x=>x.projects.includes("XY89")).map(x=>x.judge)),["J01","J02","J04"]);
 assert(!plan.assignments[0].projects.includes("BRAVO"));
 assert.equal(plan.assignments.flatMap(x=>x.projects).length,9);
 const json=JSON.stringify(plan);
 assert(!json.includes("excluded")&&!json.includes("unavailable"));
});
test("invalid plans and projects without enough independent judges fail before export",()=>{
 const projects=numbered(12);
 for(const x of [0,-1,0.4,251,NaN,undefined,'12'])assert.throws(()=>numbered(x));
 for(const x of [1,2,2.25,101])assert.throws(()=>allocate(projects,x,10));
 for(const x of [-1,0,0.5,121])assert.throws(()=>allocate(projects,3,x));
 for(const x of ['P01 J04','P25 J01','P01 J01 notes','example@invalid'])assert.throws(()=>allocate(projects,3,10,x),/excluded pair/);
 assert.throws(()=>allocate(projects,3,10,"P02 J01"),/Fewer than three eligible judges for P02/);
 assert.throws(()=>allocate(projects,5,10,"P02 J01\nP02 J02\nP02 J04"),/Fewer than three/);
 assert.throws(()=>allocate(["P01","P01"],3,10));
 assert.throws(()=>allocate([],3,10));
});
