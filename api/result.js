import {run} from '../lib/merge.js';
export default async function handler(req,res){
  res.setHeader('Cache-Control','no-store');
  try{res.status(200).json((await run()).result);}
  catch(e){console.error(e);res.status(502).json({error:e.message});}
}
