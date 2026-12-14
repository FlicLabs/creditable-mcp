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
const {total,roster,merge,rubric}=runInNewContext(functions+"\n({total,roster,merge,rubric})",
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
  assert.doesNotMatch(html,/<(?:script|link|iframe|object|img|source)\b[^>]*\b(?:src|href|data)=/i);
  assert.doesNotMatch(script,/fetch\(|sendBeacon|WebSocket|XMLHttpRequest|localStorage|sessionStorage|indexedDB|\.innerHTML\b/);
});
