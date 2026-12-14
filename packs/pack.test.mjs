import test from "node:test";
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";

const base = new URL("./creditable/", import.meta.url);
const get = file => readFile(new URL(file, base), "utf8");
const manifest = JSON.parse(await get("pack.json"));
const forms = {
  "short.md": {
    endpoint: "https://creditable.vc/apply",
    groups: 4,
    limits: [200,254,200,8000,2000,2000,2000,100,200,100,null,800],
    required: 4,
    conditional: 0,
  },
  "detailed.md": {
    endpoint: "https://creditable.vc/",
    groups: 5,
    limits: [100,100,254,null,2000,500,100,100,100,null,100,100,100,1500,null,null,3000,200,1000,1000,null,3000,3000,3000,3000,3000,3000,3000,3000,null,800],
    required: 15,
    conditional: 3,
  },
};

test("a two-entry manifest with relative, versioned, local template files", async () => {
  assert.match(manifest.id, /^[a-z0-9][a-z0-9-]{0,40}$/);
  assert.equal(manifest.id,"creditable-founders");
  assert.equal(manifest.homepage,"https://github.com/FlicLabs/creditable-mcp/tree/main/packs/creditable");
  assert(!Object.hasOwn(manifest, "source"));
  assert.deepEqual(manifest.templates.map(t => t.file),Object.keys(forms));
  assert.deepEqual((await readdir(base)).sort(), ["README.md","detailed.md","pack.json","short.md"]);
  for (const row of manifest.templates) {
    assert(Number.isInteger(row.version) && row.version >= 1);
    assert.match(row.updated,/^\d{4}-\d{2}-\d{2}$/);
    assert(row.note?.length > 0);
    assert.equal(row.formURL,forms[row.file].endpoint);
  }
});

for (const row of manifest.templates) {
  const spec = forms[row.file];
  test(row.file+" has matching metadata, applicable terms and no stored consent", async () => {
    const text=await get(row.file);
    assert(text.startsWith(["---","name: "+row.name,"application: "+row.formURL,"info: https://creditable.vc/perks","generated: "+row.updated,"---","",row.name,""].join("\n")));
    assert.match(text,/This draft sends nothing/);
    assert.match(text,/7% equity/);
    assert.match(text,/\$200\/month/);
    assert.match(text,/Providers decide eligibility/);
    assert.doesNotMatch(text,/@|<script|\[x\]|consent\s*[:=]|founder_authorized|#(?:ref|group|workshop)=|CR-[0-9a-f]{12}/i);
    for (const match of text.matchAll(/https?:\/\/[^\s]+/g)) assert.equal(new URL(match[0]).origin,"https://creditable.vc");
  });
  test(row.file+" limits, required fields, optional prompts and collaboration", async () => {
    const text=await get(row.file);
    const lines=text.split("\n");
    const prompts=lines.filter(s=>s.startsWith("## "));
    assert.equal(new Set(prompts).size,prompts.length);
    assert.equal(lines.filter(s=>s.startsWith("# ")).length,spec.groups);
    const limits=prompts.map(line=>line.match(/\(([\d,]+) chars\)$/)?.[1]).map(n=>n ? Number(n.replaceAll(",","")) : null);
    assert.deepEqual(limits,spec.limits);
    assert.equal(lines.filter(s=>s.startsWith("### Required.")).length,spec.required);
    assert.equal(lines.filter(s=>s.startsWith("### Required if")).length,spec.conditional);
    assert.equal(lines.filter(s=>s.startsWith("### Optional.")).length,prompts.length-spec.required-spec.conditional);
    assert.match(text,/Solo applications get the same consideration/);
    if(row.file==="short.md") assert.match(text,/PDF up to 24 MB/);
    else assert.match(text,/up to 3 MB/);
  });
  test(row.file+" has one instruction per question and no answers or draft markers", async () => {
    const lines=(await get(row.file)).split("\n");
    const start=lines.findIndex(l=>l.startsWith("# "));
    assert(start>0);
    for (let i=start;i<lines.length;i++) {
      const l=lines[i];
      if(!l)continue;
      assert.match(l,/^#{1,3} \S/);
      if(l.startsWith("## "))assert.match(lines[i+1],/^### (Required|Optional)/);
      if(l.startsWith("### "))assert.match(lines[i-1],/^## /);
    }
  });
}
