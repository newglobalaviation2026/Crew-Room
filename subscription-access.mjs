import {statusOf,toMillis,nextJakartaMidnight} from './subscription-core.mjs?v=20261229-wib-countdown-v1';

// Shared client-side gate. Firestore Security Rules remain the authority.
export function createSubscriptionGate({db,doc,onSnapshot,onChange,onDetails,now=Date.now,setTimer=setTimeout,clearTimer=clearTimeout}){
 let uid=null,stop=null,timer=null,license=null,verified=false,state='checking',generation=0;
 const ref=doc(db,'skyopsSubscription','license');
 const emit=next=>{if(state===next)return;state=next;onChange(next)};
 const details=()=>onDetails?.({license,verified,state,now:now(),uid});
 function cancelTimer(){if(timer!==null){clearTimer(timer);timer=null;}}
 function evaluate(){
   cancelTimer();
   if(!uid||!verified){if(state!=='unverified')emit('checking');details();return false;}
   const t=now(),result=statusOf(license,t);
   if(!result.active){emit(result.state==='expired'?'expired':'unconfigured');details();return false;}
   emit('active');
   const expiry=toMillis(license?.expiresAt);
   if(expiry!==null){
     // When a status view is present, update at each remaining-day boundary as well as expiry.
     const countdownBoundary=onDetails?nextJakartaMidnight(t)-t:Infinity;
     timer=setTimer(evaluate,Math.max(1,Math.min(2147483647,expiry-t,countdownBoundary)));
   }
   details();
   return true;
 }
 function reset(){++generation;if(stop)stop();stop=null;cancelTimer();uid=null;license=null;verified=false;emit('checking');details();}
 function start(owner){
   if(!owner){reset();return;}
   if(uid===owner&&stop){evaluate();return;}
   reset();uid=owner;details();const g=generation;
   stop=onSnapshot(ref,{includeMetadataChanges:true},snap=>{
     if(g!==generation||snap.metadata.fromCache||snap.metadata.hasPendingWrites)return;
     verified=true;license=snap.exists()?snap.data():null;evaluate();
   },()=>{if(g!==generation)return;cancelTimer();verified=false;license=null;emit('unverified');details();});
 }
 return {start,reset,recheck:evaluate,isActive:()=>uid!==null&&verified&&statusOf(license,now()).active,getState:()=>state};
}

