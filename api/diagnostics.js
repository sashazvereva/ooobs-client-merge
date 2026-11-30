import {run} from '../lib/merge.js';
export default async function handler(req,res){
  res.setHeader('Cache-Control','no-store');
  try{const {result,service_contacts}=await run();res.status(200).json({stats:result.stats,service_contacts});}
  catch(e){console.error(e);res.status(502).json({error:e.message});}
}
