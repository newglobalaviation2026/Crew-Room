import {statusOf,toMillis} from './subscription-core.mjs';

// Shared client-side gate. Firestore Security Rules remain the authority.
export function createSubscriptionGate({db,doc,onSnapshot,onChange,now=Date.now,setTimer=setTimeout,clearTimer=clearTimeout}){
 let uid=null,stop=null,timer=null,license=null,verified=false,state='checking',generation=0;
 const ref=doc(db,'skyopsSubscription','license');
 const emit=next=>{if(state===next)return;state=next;onChange(next)};
 function cancelTimer(){if(timer!==null){clearTimer(timer);timer=null;}}
 function evaluate(){
   cancelTimer();
   if(!uid||!verified){emit('checking');return false;}
   const t=now(),result=statusOf(license,t);
   if(!result.active){emit(result.state==='expired'?'expired':'unconfigured');return false;}
   emit('active');
   const expiry=toMillis(license?.expiresAt);
   if(expiry!==null)timer=setTimer(evaluate,Math.max(1,Math.min(2147483647,expiry-t)));
   return true;
 }
 function reset(){++generation;if(stop)stop();stop=null;cancelTimer();uid=null;license=null;verified=false;emit('checking');}
 function start(owner){
   if(!owner){reset();return;}
   if(uid===owner&&stop){evaluate();return;}
   reset();uid=owner;const g=generation;
   stop=onSnapshot(ref,{includeMetadataChanges:true},snap=>{
     if(g!==generation||snap.metadata.fromCache||snap.metadata.hasPendingWrites)return;
     verified=true;license=snap.exists()?snap.data():null;evaluate();
   },()=>{if(g!==generation)return;cancelTimer();verified=false;license=null;emit('unverified');});
 }
 return {start,reset,recheck:evaluate,isActive:()=>uid!==null&&verified&&statusOf(license,now()).active,getState:()=>state};
}
