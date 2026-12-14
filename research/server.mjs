import {McpServer} from "@modelcontextprotocol/sdk/server/mcp.js";
import {StdioServerTransport} from "@modelcontextprotocol/sdk/server/stdio.js";
import {tools,lookup} from "./tools.mjs";

const server=new McpServer({name:"creditable-local-research",version:"1.0.0"});
for(const t of tools){
  server.registerTool(t.name,{
    title:t.title,description:t.description,inputSchema:t.input,
    annotations:{readOnlyHint:true,destructiveHint:false,idempotentHint:true,openWorldHint:false}
  },async input=>{
    const result=lookup(t.name,input);
    return {content:[{type:"text",text:JSON.stringify(result)}],structuredContent:result};
  });
}
await server.connect(new StdioServerTransport());
