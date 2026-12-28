// Staging-only transformation; does not deploy or modify the input.
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
const prefix=/^allow\s+(?:get|list|read|create|update|delete|write)(?:\s*,\s*(?:get|list|read|create|update|delete|write))*\s*:\s*if\s*/;
function skipTrivia(src,i){
 if(src[i]==="'"||src[i]==='"'){
  const q=src[i++];while(i<src.length){if(src[i]==='\\'){i+=2;continue}if(src[i++]===q)return i}throw new Error('Unclosed quoted string');
 }
 if(src.startsWith('//',i)){const end=src.indexOf('\n',i);return end<0?src.length:end}
 if(src.startsWith('/*',i)){const end=src.indexOf('*/',i+2);if(end<0)throw new Error('Unclosed comment');return end+2}
 return i;
}
export function gateRules(base,fragment,{expectedCount=320}={}){
 if(base.includes('gaSubscriptionLive')||base.includes('match /skyopsSubscription/license'))throw new Error('Subscription rules already present');
 let cursor=0,parts=[],last=0,count=0,wrapped=0,exceptions=[];
 while(cursor<base.length){
  const skip=skipTrivia(base,cursor);if(skip!==cursor){cursor=skip;continue}
  const m=!/[A-Za-z0-9_]/.test(base[cursor-1]||'')?base.slice(cursor).match(prefix):null;
  if(!m){cursor++;continue}
  const start=cursor+m[0].length;let end=start;
  while(end<base.length&&base[end]!==';'){const s=skipTrivia(base,end);end=s===end?end+1:s}
  if(end>=base.length)throw new Error('Unclosed allow condition');
  const expr=base.slice(start,end),x=expr.trim();count++;
  let next=null;
  if(x==='true'||x==='false'||x==="setting in ['branding','positions']"){exceptions.push(x)}
  else if(x==='crewSignedIn() && (request.auth.uid == uid || crewAdmin())'){
   exceptions.push('self profile');next='crewSignedIn() && (request.auth.uid == uid || (crewAdmin() && gaSubscriptionLive()))';
  }else{wrapped++;next='('+expr+') && gaSubscriptionLive()'}
  if(next!==null){parts.push(base.slice(last,start),next);last=end}
  cursor=end+1;
 }
 if(count!==expectedCount)throw new Error('Unexpected permission count: '+count+' (expected '+expectedCount+')');
 parts.push(base.slice(last));const result=parts.join('');
 const pos=result.lastIndexOf('\n}',result.lastIndexOf('\n}')-1);
 if(pos<0||!/^\s*}\s*}\s*$/.test(result.slice(pos)))throw new Error('Unexpected root rules ending');
 return {source:result.slice(0,pos)+'\n'+fragment+'\n'+result.slice(pos),count,wrapped,exceptions};
}
if(process.argv[1]&&fileURLToPath(import.meta.url)===process.argv[1]){
 const [input,output,fragmentPath='subscription.rules.fragment']=process.argv.slice(2);
 if(!input||!output||input===output)throw new Error('Usage: node prepare-subscription-rules.mjs <live-source> <new-output> [fragment] (never overwrite source)');
 const prepared=gateRules(fs.readFileSync(input,'utf8'),fs.readFileSync(fragmentPath,'utf8'));
 fs.writeFileSync(output,prepared.source,{flag:'wx'});
 console.log(JSON.stringify({count:prepared.count,wrapped:prepared.wrapped,exceptions:prepared.exceptions,sourceLength:prepared.source.length}));
}
