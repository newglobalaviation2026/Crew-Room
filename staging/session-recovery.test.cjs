const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const html=fs.readFileSync(__dirname+'/../index.html','utf8');
const helper=html.slice(html.indexOf('  function showSavedSessionRetry('),html.indexOf('  byId(\'retry-saved-session\').onclick='));
function harness({pending=false,checking=false,registering=false,logout=false,user={uid:'u'}}={}){
 let called=0,shown=0,hidden=true,err=0;const context={auth:{currentUser:user},sessionRetryPending:pending,sessionChecking:checking,registering,explicitLogout:logout,loginScreen(){shown++;context.sessionRetryPending=false;hidden=true},byId:id=>({classList:{remove(){hidden=false}}}),dbError(){err++},validateSession(u){called++;assert.equal(u,context.auth.currentUser)}};
 vm.createContext(context);vm.runInContext(helper,context);return {context,called:()=>called,shown:()=>shown,hidden:()=>hidden,err:()=>err};
}
test('saved session on profile error exposes retry without signout',()=>{let h=harness();h.context.showSavedSessionRetry({uid:'u'},Error('offline'));assert.equal(h.shown(),1);assert.equal(h.hidden(),false);assert.equal(h.context.sessionRetryPending,true);assert.equal(h.called(),0)});
test('online or button retry validates existing account once',()=>{let h=harness({pending:true});h.context.resumeSavedSession();h.context.resumeSavedSession();assert.equal(h.called(),1);assert.equal(h.context.sessionRetryPending,false)});
for(const [label,opts] of [['no pending error',{}],['already checking',{pending:true,checking:true}],['registration',{pending:true,registering:true}],['explicit logout',{pending:true,logout:true}],['no saved user',{pending:true,user:null}]])test(label+' never restarts auth',()=>{let h=harness(opts);h.context.resumeSavedSession();assert.equal(h.called(),0)});
test('stale account cannot reveal session retry',()=>{let h=harness();h.context.showSavedSessionRetry({uid:'other'},Error('offline'));assert.equal(h.shown(),0);assert.equal(h.hidden(),true)});
test('local persistence before password login, no custom credential storage',()=>{assert.match(html,/await setPersistence\(auth,browserLocalPersistence\)[\s\S]{0,250}signInWithEmailAndPassword\(auth,email/);assert.doesNotMatch(helper,/localStorage|sessionStorage|signOut/);});
test('subscription and account checks still enforced',()=>{assert.match(html,/if\(!p\|\|p.active!==true\)/);assert.match(html,/if\(!subscriptionGate.isActive\(\)\)return/);assert.match(html,/await signOut\(auth\);byId\('login-form'\)/)});
