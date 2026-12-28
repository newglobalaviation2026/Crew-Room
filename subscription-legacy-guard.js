// Global Aviation legacy subscription UI; existing authentication and database stay unchanged.
(function(root){
  'use strict';
  const DAY=86400000;
  const asMillis=v=>v instanceof Date?v.getTime():typeof v==='number'?v:typeof v?.toMillis==='function'?v.toMillis():NaN;
  function stateOf(d,now) {
    const start=asMillis(d?.periodStart),expiry=asMillis(d?.expiresAt);
    if(!Number.isFinite(start)||start>now)return 'unverified';
    if(d.plan==='lifetime')return d.expiresAt===null?'active':'unverified';
    if(!['12_months','24_months','trial_7','trial_14','trial_30'].includes(d.plan)||!Number.isFinite(expiry)||expiry<=start)return 'unverified';
    return now>=expiry?'expired':'active';
  }
  function mount({watchAuth,watchLicense,requireSession=false,render,now=Date.now,setTimer=setTimeout,clearTimer=clearTimeout}){
    let generation=0,stop=null,timer=null,license=null,verified=false,state='checking',waiters=[];
    function cancel(){if(timer!==null){clearTimer(timer);timer=null;}}
    function display(next){
      state=next;render(next);
      if(next!=='checking'){let pending=waiters;waiters=[];for(let f of pending)f(next);}
    }
    function recompute(){
      cancel();if(!verified){display('checking');return}
      const n=now(),next=stateOf(license,n);display(next);
      if(next==='active'&&license.expiresAt!==null)timer=setTimer(recompute,Math.max(1,Math.min(2147483647,asMillis(license.expiresAt)-n)));
    }
    display('checking');
    watchAuth(user=>{
      ++generation;if(stop)stop();stop=null;cancel();license=null;verified=false;
      if(!user){display(requireSession?'sign-in':'signed-out');return}
      if(user.isAnonymous){display('unverified');return}
      display('checking');const g=generation;
      stop=watchLicense(s=>{
        if(g!==generation||s.metadata?.fromCache||s.metadata?.hasPendingWrites)return;
        const exists=typeof s.exists==='function'?s.exists():s.exists;
        license=exists?s.data():null;verified=true;recompute();
      },()=>{if(g!==generation)return;cancel();verified=false;license=null;display('unverified')});
    });
    function check(){if(verified)recompute();}
    function requireActive(){
      check();if(state==='active')return Promise.resolve();
      if(state!=='checking')return Promise.reject(new Error('Subscription inactive or not verified.'));
      return new Promise((resolve,reject)=>{
        const end=setTimer(()=>{waiters=waiters.filter(f=>f!==done);reject(new Error('Subscription verification timed out.'));},15000);
        const done=next=>{clearTimer(end);next==='active'?resolve():reject(new Error('Subscription inactive or not verified.'));};
        waiters.push(done);
      })
    }
    return {check,requireActive,getState:()=>state};
  }
  function mountUI(options){
    const d=document.createElement('dialog');d.setAttribute('aria-labelledby','ga-legacy-license-title');d.id='ga-legacy-license';
    d.style.cssText='box-sizing:border-box;width:min(92vw,440px);max-height:90vh;overflow:auto;border:1px solid #b18c42;border-radius:20px;padding:24px;background:#fff;color:#141414;box-shadow:0 20px 64px #0005;font:16px/1.5 system-ui,sans-serif;text-align:left;z-index:2147483647';
    const h=document.createElement('h2');h.id='ga-legacy-license-title';h.style.cssText='font-size:23px;font-weight:750;margin:0 0 8px';
    const p=document.createElement('p');p.style.cssText='color:#555;margin:0 0 20px';
    const a=document.createElement('a');a.href='https://newglobalaviation2026.github.io/Crew-Room/';a.textContent='Return to Crew Room';a.style.cssText='display:inline-block;background:#d7b66c;color:#151515;text-decoration:none;font-weight:700;border-radius:11px;padding:12px 16px';
    d.append(h,p,a);document.body.append(d);d.addEventListener('cancel',e=>e.preventDefault());
    function render(state){
      if(state==='active'||state==='signed-out'){if(d.open)d.close();return}
      h.textContent=state==='expired'?'Subscription expired':state==='sign-in'?'Sign in through Crew Room':state==='checking'?'Verifying access…':'Subscription unavailable';
      p.textContent=state==='expired'?'This company’s subscription has ended. Contact SkyOps Solution or return to Crew Room for renewal.':state==='sign-in'?'Sign in to your Global Aviation Crew Room account to use this application.':state==='checking'?'Confirming the company subscription.':'Unable to confirm an active company subscription. Return to Crew Room or contact your administrator.';
      if(!d.open)d.showModal();
    }
    const g=mount({...options,render});
    window.addEventListener('pageshow',g.check);document.addEventListener('visibilitychange',()=>{if(!document.hidden)g.check()});
    return g;
  }
  root.gaMountLegacyLicenseGuard=mountUI;
  if(typeof module==='object'&&module.exports)module.exports={stateOf,mount};
})(typeof window==='object'?window:globalThis);
