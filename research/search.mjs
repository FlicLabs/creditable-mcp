import {lookup,tools,manifest} from "./tools.mjs";

const [command,args="{}",...other]=process.argv.slice(2);
if(!command||command==="--help"){
  console.log("Use node search.mjs TOOL [JSON]. Local read-only snapshot "+manifest.reviewed+".");
  for(const t of tools)console.log(t.name+"  "+t.title);
}else{
  try{
    if(args.length>1500||other.length)throw Error();
    console.log(JSON.stringify(lookup(command,JSON.parse(args)),null,2));
  }catch{
    console.error("Unknown tool or invalid input. See README for accepted filters. Do not pass private data.");
    process.exitCode=1;
  }
}
