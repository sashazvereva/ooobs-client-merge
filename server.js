import http from 'node:http';
import {run} from './lib/merge.js';
http.createServer(async(req,res)=>{
  const p=new URL(req.url,'http://localhost').pathname;
  res.setHeader('Content-Type','application/json; charset=utf-8');res.setHeader('Cache-Control','no-store');
  try{if(!['/','/api/result','/api/diagnostics'].includes(p)){res.statusCode=404;return res.end('{"error":"Not found"}');}const {result,service_contacts}=await run();res.end(JSON.stringify(p==='/api/diagnostics'?{stats:result.stats,service_contacts}:result));}
  catch(e){res.statusCode=502;res.end(JSON.stringify({error:e.message}));}
}).listen(Number(process.env.PORT||3000),'0.0.0.0',()=>console.log('http://localhost:'+ (process.env.PORT||3000)+'/api/result'));
