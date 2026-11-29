// Fail closed before publishing the v2 frontend to the official Tools domain.
const base='https://api-tools.jenlow.net';
const origin='https://tools.jenlow.net';
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
for(let attempt=1;attempt<=30;attempt++){
  try{
    const health=await fetch(base+'/health',{signal:AbortSignal.timeout(5000),cache:'no-store'});
    const info=await health.json();
    if(!health.ok||info.studioSchema!=='v2'||info.security!=='bound'||info.functionalBackend!=='studio_configured')throw Error('API v2 is not ready');
    const anon=await fetch(base+'/tools/studios/workspace',{headers:{Origin:origin},signal:AbortSignal.timeout(5000)});
    const denied=await fetch(base+'/tools/studios/workspace',{headers:{Origin:'https://invalid.example'},signal:AbortSignal.timeout(5000)});
    if(anon.status!==401||anon.headers.get('access-control-allow-origin')!==origin||denied.status!==403)throw Error('Gateway security smoke check failed');
    console.log('Tools API v2 ready; anonymous access and foreign origin rejected.');
    process.exit(0);
  }catch(e){console.log('Attempt '+attempt+': '+e.message);if(attempt<30)await sleep(5000);}
}
process.exitCode=1;
