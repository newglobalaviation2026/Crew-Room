// Staging-only. Exact map-key constraints can be expressed as set equality.
// Never applies or deploys a rule. Re-run Firebase Rules tests before release.
const literalList = String.raw`\[(?:\s*'[A-Za-z0-9_]+'\s*,)*\s*'[A-Za-z0-9_]+'\s*\]`;
const keyExpr = String.raw`([A-Za-z_]\w*(?:\.\w+)*)\.keys\(\)`;
const exactSize = new RegExp('^'+keyExpr+String.raw`\.size\(\)\s*==\s*(\d+)\s*&&\s*\1\.keys\(\)\.hasOnly\((`+literalList+String.raw`)\)`);
const pair = new RegExp('^'+keyExpr+String.raw`\.(hasAll|hasOnly)\((`+literalList+String.raw`)\)\s*&&\s*\1\.keys\(\)\.(hasAll|hasOnly)\((`+literalList+String.raw`)\)`);
const values = s => [...s.matchAll(/'([A-Za-z0-9_]+)'/g)].map(x=>x[1]);
function skip(src,i){
 const ch=src[i];
 if(ch==="'"||ch==='"'){let j=i+1;while(j<src.length){if(src[j]==='\\'){j+=2;continue}if(src[j++]===ch)return j}throw Error('Unclosed string')}
 if(src.startsWith('//',i)){let j=src.indexOf('\n',i);return j<0?src.length:j}
 if(src.startsWith('/*',i)){let j=src.indexOf('*/',i+2);if(j<0)throw Error('Unclosed comment');return j+2}
 return i;
}
export function compactExactKeys(src){
 let out='',last=0,i=0,changes=[];
 while(i<src.length){
  let j=skip(src,i);if(j!==i){i=j;continue}
  if(!/[\w.]/.test(src[i-1]||'')&&/[A-Za-z_]/.test(src[i])){
   let m=src.slice(i).match(exactSize), list=null;
   if(m){let a=values(m[3]);if(a.length===Number(m[2])&&new Set(a).size===a.length)list=m[3]}
   else {m=src.slice(i).match(pair);if(m&&m[2]!==m[4]){let a=values(m[3]),b=values(m[5]);if(new Set(a).size===a.length&&new Set(b).size===b.length&&a.length===b.length&&a.every(x=>b.includes(x)))list=m[3]}}
   if(list!==null){const replacement=m[1]+'.keys().toSet() == '+list+'.toSet()';out+=src.slice(last,i)+replacement;changes.push({before:m[0],after:replacement,offset:i});i+=m[0].length;last=i;continue}
  }
  i++;
 }
 return {source:out+src.slice(last),changes};
}
