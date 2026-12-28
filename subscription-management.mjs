import {PLANS,previewPlan,statusOf,formatDate,toMillis,replacementWarning,nextJakartaMidnight} from './subscription-core.mjs?v=20261229-wib-countdown-v1';
export function mountSubscriptionPanel({db,auth,doc,getDocFromServer,runTransaction,serverTimestamp,Timestamp,isSuper}){
 const $=id=>document.getElementById(id);
 const modal=$('subscription-dialog'),button=$('btn-subscription'),ref=doc(db,'skyopsSubscription','license');
 let license=null,verified=false,manager=false,busy=false,dayTimer=null;
 function stopDayTimer(){if(dayTimer!==null){clearTimeout(dayTimer);dayTimer=null;}}
 function scheduleDayUpdate(now){
   stopDayTimer();if(!modal.open||!verified)return;
   const expiry=toMillis(license?.expiresAt);
   const delay=Math.min(nextJakartaMidnight(now)-now,expiry!==null&&expiry>now?expiry-now:Infinity);
   dayTimer=setTimeout(status,Math.max(1,delay));
 }
 const format=v=>v===null?'No expiry':formatDate(v);
 function status(){
   const now=Date.now(),st=verified?statusOf(license,now):{state:'unverified'};
   scheduleDayUpdate(now);
   $('subscription-status').textContent=({unverified:'Not verified',unconfigured:'Not configured',invalid:'Invalid licence',active:'Valid',expiring:'Warning · Expiring soon',expired:'Expired',lifetime:'Valid · Lifetime'})[st.state]||'Not verified';
   $('subscription-plan').textContent=PLANS[license?.plan]?.label||'—';
   $('subscription-start').textContent=license?.periodStart?format(toMillis(license.periodStart)):'—';
   $('subscription-expiry').textContent=license?format(toMillis(license.expiresAt)):'—';
   $('subscription-days').textContent=st.daysRemaining==null?'—':String(st.daysRemaining);
   $('subscription-authority').textContent=manager?'Authorized Super Admin.':'Only Super Admin may apply or renew a plan.';
   $('subscription-save').disabled=!verified||!manager||busy;
   if(!verified){$('subscription-preview').textContent='Connect to verify the current subscription before making a change.';return}
   try{
     const next=previewPlan(license,$('subscription-choice').value,now);
     $('subscription-preview').textContent='Selected plan: '+PLANS[next.plan].label+' · Expiry: '+format(next.expiresAt)+(replacementWarning(license,next.plan)?' · '+replacementWarning(license,next.plan):'');
   }catch(e){$('subscription-preview').textContent=e.message;$('subscription-save').disabled=true}
 }
 async function refresh(keepMessage=false){
   verified=false;manager=false;license=null;status();
   try{
     const u=auth.currentUser;if(!u||!isSuper())throw new Error('Super Admin sign-in required.');
     const snap=await getDocFromServer(ref);
     if(auth.currentUser?.uid!==u.uid||!isSuper())throw new Error('Session changed. Sign in again.');
     license=snap.exists()?snap.data():null;verified=true;manager=isSuper();
     if(!keepMessage)$('subscription-message').textContent='';
   }catch(e){$('subscription-message').textContent='Unable to verify subscription. No changes made.';}
   status();
 }
 button.addEventListener('click',()=>{if(!isSuper())return;modal.showModal();void refresh()});
 $('subscription-close').addEventListener('click',()=>modal.close());
 modal.addEventListener('close',stopDayTimer);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden&&modal.open)status();});
 window.addEventListener('pageshow',()=>{if(modal.open)status();});
 $('subscription-choice').addEventListener('change',status);
 $('subscription-save').addEventListener('click',async()=>{
   if(busy||!verified||!manager||!isSuper()||!auth.currentUser)return;
   const plan=$('subscription-choice').value,uid=auth.currentUser.uid;
   const expectedRevision=license?.revision??null;
   let choice;try{choice=previewPlan(license,plan,Date.now())}catch(e){status();return}
   const warning=replacementWarning(license,plan);
   if(!confirm('Apply '+PLANS[plan].label+' subscription?\nCurrent: '+(PLANS[license?.plan]?.label||'Not configured')+' · '+(license?format(toMillis(license.expiresAt)):'—')+'\nNew expiry: '+format(choice.expiresAt)+(warning?'\n'+warning:'')+'\nExisting operational records will not be changed.'))return;
   busy=true;status();
   try{
     await runTransaction(db,async tx=>{
       if(auth.currentUser?.uid!==uid||!isSuper())throw new Error('Session changed.');
       const snap=await tx.get(ref),old=snap.exists()?snap.data():null;
       if((old?.revision??null)!==expectedRevision)throw new Error('Subscription changed. Review and confirm the latest plan.');
       const next=previewPlan(old,plan,Date.now());
       tx.set(ref,{plan,periodStart:serverTimestamp(),expiresAt:next.expiresAt===null?null:Timestamp.fromMillis(next.expiresAt),createdAt:old?.createdAt||serverTimestamp(),updatedAt:serverTimestamp(),revision:old?old.revision+1:1});
     });
     $('subscription-message').textContent='Subscription updated.';
   }catch(e){$('subscription-message').textContent='Subscription not updated: '+(e.code||e.message);}
   finally{busy=false;await refresh(true)}
 });
}

