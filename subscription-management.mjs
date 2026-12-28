import {PLANS,previewPlan,statusOf,formatDate,toMillis} from './subscription-core.mjs';
export function mountSubscriptionPanel({db,auth,doc,getDocFromServer,runTransaction,serverTimestamp,Timestamp,isSuper}){
 const $=id=>document.getElementById(id);
 const modal=$('subscription-dialog'),button=$('btn-subscription'),ref=doc(db,'skyopsSubscription','license');
 let license=null,verified=false,manager=false,busy=false;
 const format=v=>v===null?'No expiry':formatDate(v);
 function status(){
   const now=Date.now(),st=verified?statusOf(license,now):{state:'unverified'};
   $('subscription-status').textContent=({unverified:'Not verified',unconfigured:'Not configured',invalid:'Invalid licence',active:'Active',expiring:'Expiring soon',expired:'Expired',lifetime:'Lifetime active'})[st.state]||'Not verified';
   $('subscription-plan').textContent=PLANS[license?.plan]?.label||'—';
   $('subscription-start').textContent=license?.periodStart?format(toMillis(license.periodStart)):'—';
   $('subscription-expiry').textContent=license?format(toMillis(license.expiresAt)):'—';
   $('subscription-days').textContent=st.daysRemaining==null?'—':String(st.daysRemaining);
   $('subscription-authority').textContent=manager?'Authorized SkyOps Master administrator.':'Only an authorized SkyOps Master administrator may apply or renew a plan.';
   $('subscription-save').disabled=!verified||!manager||busy;
   if(!verified){$('subscription-preview').textContent='Connect to verify the current subscription before making a change.';return}
   try{
     const next=previewPlan(license,$('subscription-choice').value,now);
     $('subscription-preview').textContent='Selected plan: '+PLANS[next.plan].label+' · Expiry: '+format(next.expiresAt);
   }catch(e){$('subscription-preview').textContent=e.message;$('subscription-save').disabled=true}
 }
 async function refresh(){
   verified=false;manager=false;license=null;status();
   try{
     const u=auth.currentUser;if(!u||!isSuper())throw new Error('Super Admin sign-in required.');
     const [snap,token]=await Promise.all([getDocFromServer(ref),u.getIdTokenResult()]);
     if(auth.currentUser?.uid!==u.uid||!isSuper())throw new Error('Session changed. Sign in again.');
     license=snap.exists()?snap.data():null;verified=true;manager=token.claims.skyopsSubscriptionAdmin===true;
     $('subscription-message').textContent='';
   }catch(e){$('subscription-message').textContent='Unable to verify subscription. No changes made.';}
   status();
 }
 button.addEventListener('click',()=>{if(!isSuper())return;modal.showModal();void refresh()});
 $('subscription-close').addEventListener('click',()=>modal.close());
 $('subscription-choice').addEventListener('change',status);
 $('subscription-save').addEventListener('click',async()=>{
   if(busy||!verified||!manager||!isSuper()||!auth.currentUser)return;
   const plan=$('subscription-choice').value,uid=auth.currentUser.uid;
   if(!confirm('Apply '+PLANS[plan].label+' subscription? Existing operational records will not be changed.'))return;
   busy=true;status();
   try{
     await runTransaction(db,async tx=>{
       if(auth.currentUser?.uid!==uid||!isSuper())throw new Error('Session changed.');
       const snap=await tx.get(ref),old=snap.exists()?snap.data():null;
       const next=previewPlan(old,plan,Date.now());
       tx.set(ref,{plan,periodStart:serverTimestamp(),expiresAt:next.expiresAt===null?null:Timestamp.fromMillis(next.expiresAt),createdAt:old?.createdAt||serverTimestamp(),updatedAt:serverTimestamp(),revision:old?old.revision+1:1});
     });
     $('subscription-message').textContent='Subscription updated.';
   }catch(e){$('subscription-message').textContent='Subscription not updated: '+(e.code||e.message);}
   finally{busy=false;await refresh()}
 });
}
