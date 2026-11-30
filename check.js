import {run} from './lib/merge.js';
try{const {result,service_contacts}=await run();console.log(JSON.stringify({stats:result.stats,service_contacts},null,2));}catch(e){console.error(e);process.exitCode=1;}
