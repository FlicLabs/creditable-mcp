// Pure analysis shared by the standalone CLI and the browser. No I/O.
export const LIMITS = Object.freeze({ files: 24, bytes: 524288, total: 2097152 });
export const EXAMPLE = Object.freeze([
  { name: "package.json", text: JSON.stringify({
    dependencies: { "@supabase/supabase-js": "^2.0.0", "posthog-js": "^1", "@sentry/nextjs": "^9", "openai": "^6" },
    devDependencies: { wrangler: "^4.0.0" }
  }, null, 2) },
  { name: "requirements.txt", text: "sentry-sdk[fastapi]>=2\nboto3>=1.35\n" }
]);

export function ecosystem(name) {
  if (name === "package.json") return "npm";
  if (/^requirements(?:[-_.][a-z0-9_-]+)?\.txt$/i.test(name)) return "pypi";
  return null;
}

const pyName = name => name.toLowerCase().replace(/[-_.]+/g, "-");
const isRecord = x => x !== null && !Array.isArray(x) && typeof x === "object";
const textEncoder = new TextEncoder();
const sections = ["dependencies","optionalDependencies","peerDependencies","devDependencies"];

// No installs or network lookups. Ignore local paths, repositories, remote URLs and overrides.
function packageList(text, take, stats, includeDev) {
  let obj;
  try { obj = JSON.parse(text); } catch { throw new Error("Expected valid package.json data."); }
  if (!isRecord(obj)) throw new Error("Expected an object in package.json.");
  for (const field of sections) {
    if (!Object.hasOwn(obj,field)) continue;
    if (!isRecord(obj[field])) throw new Error("Expected an object for "+field+".");
    for (const [raw, spec] of Object.entries(obj[field])) {
      const dev = field === "devDependencies";
      if (dev && !includeDev) { stats.devSkipped++; continue; }
      if (typeof spec !== "string") { stats.skipped++; continue; }
      const value = spec.trim();
      let name = raw;
      if (value.startsWith("npm:")) {
        const alias = /^npm:((?:@[a-z0-9_.-]+\/)?[a-z0-9_.-]+)(?:@[\w .|+<>=^~*-]+)?$/i.exec(value);
        if (!alias) { stats.skipped++; continue; }
        name = alias[1];
      } else if (!/^[\w .|+<>=^~*-]*$/.test(value) || value==="." || value==="..") {
        stats.skipped++; continue;
      }
      if (!/^(?:@[a-z0-9_.-]+\/)?[a-z0-9_.-]+$/.test(name) || name.length>214) {
        stats.skipped++; continue;
      }
      take(name,field);
    }
  }
}

// Read a conservative subset of pip requirements. No includes, expansion or marker evaluation.
function requirements(text, name, take, stats, includeDev) {
  const dev = /^requirements[-_.](?:dev|development|test|tests|lint|docs)\.txt$/i.test(name);
  let continuation = false;
  for (const raw of text.split(/\r\n?|\n/)) {
    const line = raw.trim();
    const tail = continuation;
    continuation = line.endsWith("\\");
    if (tail || !line || line[0]==="#") continue;
    if (dev && !includeDev) { stats.devSkipped++; continue; }
    const clean = line.split(/\s(?:#|--hash=)/,1)[0].replace(/\\$/,"").trim();
    const head = clean.match(/^([a-z0-9][a-z0-9._-]*)(?:\[[a-z0-9_. ,\-]+\])?(.*)$/i);
    if (!head || head[1].length>214) { stats.skipped++; continue; }
    if (continuation && !/\s--hash=/.test(line)) { stats.skipped++; continue; }
    const rest = head[2].trim(), mark = rest.indexOf(";");
    const pin = (mark<0 ? rest : rest.slice(0,mark)).trim();
    if (pin && !/^(?:===|==|~=|!=|>=|<=|<|>)\s*[a-z0-9*][\w.*,~+!<>= -]*$/i.test(pin)) {
      stats.skipped++; continue;
    }
    take(pyName(head[1]), (dev ? "dev " : "")+(mark<0 ? "requirements" : "conditional"));
  }
}

const sourceTags = {
  "Direct application":"Start with the provider",
  "Multiple routes":"Check the available tiers",
  "Funding required":"Check funding history",
  "Affiliation required":"Verify the partner route"
};
export function inspect(files, catalog, {includeDev=false}={}) {
  if (!Array.isArray(files) || files.length<1 || files.length>LIMITS.files)
    throw new Error("Choose between 1 and "+LIMITS.files+" files.");
  const ids=new Set(), known=new Map(), results=new Map();
  for (const p of catalog.programs) {
    if (!Object.hasOwn(sourceTags,p.access) || ids.has(p.id) || !p.official_url.startsWith("https://"))
      throw new Error("Invalid program record.");
    ids.add(p.id);
    for (const kind of ["npm","pypi"]) for (const n of p[kind]) {
      const key=kind+":"+n;
      if (known.has(key)) throw new Error("Duplicate package mapping.");
      known.set(key,p);
    }
  }
  let total=0;
  const inputs=[];
  const unique=new Set();
  for (const [i,file] of files.entries()) {
    const no=i+1, kind=ecosystem(file?.name);
    if (!kind || typeof file?.text !== "string") throw new Error("File "+no+" must be package.json or requirements*.txt.");
    if (file.text.length>LIMITS.bytes) throw new Error("File "+no+" exceeds 512 KiB.");
    const bytes=textEncoder.encode(file.text).length;
    if (bytes>LIMITS.bytes) throw new Error("File "+no+" exceeds 512 KiB.");
    total+=bytes;
    if (total>LIMITS.total) throw new Error("The selected files exceed 2 MiB together.");
    if (file.text.includes("\0")) throw new Error("File "+no+" must be UTF-8 text.");
    const stats={ file:no, kind, inspected:0, matched:0, skipped:0, devSkipped:0 };
    function take(name,section) {
      stats.inspected++;
      const p=known.get(kind+":"+name);
      if (!p) return;
      stats.matched++;
      if (!results.has(p.id)) results.set(p.id, {
        id:p.id, program:p.name, access:p.access, action:sourceTags[p.access],
        check:p.check, terms:p.terms, verify:p.verify_billing, url:p.official_url, evidence:[]
      });
      const evidence=results.get(p.id).evidence;
      const key=no+"|"+section+"|"+name;
      if (!unique.has(key)) {
        unique.add(key);
        evidence.push({file:no, ecosystem:kind, section, name});
      }
    }
    const text=file.text.replace(/^\uFEFF/,"");
    try {
      if (kind==="npm") packageList(text,take,stats,includeDev);
      else requirements(text,file.name,take,stats,includeDev);
    } catch(err) { throw new Error("File "+no+". "+err.message); }
    inputs.push(stats);
  }
  const order=Object.keys(sourceTags);
  const matches=[...results.values()].sort((a,b)=>order.indexOf(a.access)-order.indexOf(b.access) ||
    a.program.localeCompare(b.program,"en"));
  return {reviewed:catalog.reviewed,scope:catalog.scope,includeDev,inputs,matches};
}
