// Shared Global Aviation module-side access interstitial. Uses existing Firebase app only;
// never initializes a second app, changes persistence, signs a user out, or stores credentials.
import {getApps} from 'https://www.gstatic.com/firebasejs/11.6.1/firebase-app.js';
import {getAuth,onAuthStateChanged} from 'https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js';
import {getFirestore,doc,onSnapshot} from 'https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js';
import {createSubscriptionGate} from './subscription-access.mjs';
const APP_NAME='skyops-crew-sso',PROJECT='e-project-aviation';
const dialog=document.createElement('dialog');dialog.id='ga-module-subscription-gate';
dialog.setAttribute('aria-labelledby','ga-subscription-heading');
dialog.style.cssText='box-sizing:border-box;width:min(92vw,440px);max-height:90vh;overflow:auto;border:1px solid #b18c42;border-radius:20px;padding:24px;background:#fff;color:#141414;box-shadow:0 20px 64px #0005;font:16px/1.5 system-ui,sans-serif;text-align:left;z-index:2147483647';
const title=document.createElement('h2');title.id='ga-subscription-heading';title.style.cssText='font-size:23px;margin:0 0 8px';
const copy=document.createElement('p');copy.style.cssText='color:#555;margin:0 0 20px';
const back=document.createElement('a');back.textContent='Return to Crew Room';back.href='https://newglobalaviation2026.github.io/Crew-Room/';back.style.cssText='display:inline-block;background:#d7b66c;color:#151515;text-decoration:none;font-weight:700;border-radius:11px;padding:12px 16px';
dialog.append(title,copy,back);document.body.append(dialog);
dialog.addEventListener('cancel',e=>e.preventDefault());
function display(state){
 if(state==='active'||state==='signed-out'){if(dialog.open)dialog.close();return}
 title.textContent=state==='expired'?'Subscription expired':state==='checking'?'Verifying access…':'Subscription unavailable';
 copy.textContent=state==='expired'?'This company’s subscription has ended. Contact SkyOps Solution or return to Crew Room for renewal.':state==='checking'?'Confirming the company subscription.':'Unable to confirm an active company subscription. Return to Crew Room or contact your administrator.';
 if(!dialog.open)dialog.showModal();
}
display('checking');
let gate=null,attempt=0;
function attach(){
 const app=getApps().find(x=>x.name===APP_NAME&&x.options.projectId===PROJECT);
 if(!app){if(++attempt<=120)setTimeout(attach,250);else display('unverified');return}
 try {
  const auth=getAuth(app),db=getFirestore(app);
  gate=createSubscriptionGate({db,doc,onSnapshot,onChange:display});
  onAuthStateChanged(auth,user=>{
    if(!user){gate.reset();display('signed-out');return}
    if(user.isAnonymous){gate.reset();display('unverified');return}
    display('checking');gate.start(user.uid);if(gate.isActive())display('active');
  });
 }catch(e){display('unverified')}
}
attach();
window.addEventListener('pageshow',()=>{if(gate&&gate.getState()!=='checking')gate.recheck()});
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&gate&&gate.getState()!=='checking')gate.recheck()});
