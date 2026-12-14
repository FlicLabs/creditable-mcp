// Test-only network guard for the stdio client integration test.
import net from "node:net";
import http from "node:http";
import https from "node:https";
import tls from "node:tls";
import dgram from "node:dgram";
import dns from "node:dns";
import {syncBuiltinESMExports} from "node:module";

function block(){
  console.error("NETWORK BLOCKED");
  throw Error("NETWORK BLOCKED");
}
globalThis.fetch=block;
net.Socket.prototype.connect=block;
net.connect=net.createConnection=tls.connect=block;
http.get=http.request=https.get=https.request=block;
dgram.createSocket=dns.lookup=dns.resolve=block;
syncBuiltinESMExports();
