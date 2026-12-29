const {chromium}=require('playwright');
const http=require('http'),fs=require('fs'),assert=require('assert/strict');
const portal=fs.readFileSync('index.html','utf8');
assert.ok(!portal.includes('Restoring your existing sign-in'));
assert.ok(!/<script[^>]+src="\.\/airport-format\.js/.test(portal));
assert.ok(!portal.includes('ga-warm-visual-bootstrap'));
assert.ok(portal.includes('subscriptionGate.start(user.uid);'));
assert.ok(portal.includes('if(!stillCurrent()||snap.metadata.fromCache||snap.metadata.hasPendingWrites)return;'));
assert.ok(portal.includes('!window.gaReleaseSafeToReload(visible)'));
assert.ok(portal.includes('Promise.all([getDocFromServer(doc(usersRef,user.uid))'));
const data=portal.slice(portal.indexOf('  const MENU_PREVIEW_DB='),portal.indexOf('  window.dataSdk='));
const handler=portal.slice(portal.indexOf('  function applySubscriptionState('),portal.indexOf('  const subscriptionGate=createSubscriptionGate'));
const render=portal.slice(portal.indexOf('  function renderMenus() {'),portal.indexOf('  function openSubmenu('));
const fixture=`<!doctype html><meta charset=utf-8><style>.hidden{display:none}</style><div id="app"><div id="menu-sync-status" class="hidden"></div><div id="connection-status" class="hidden"></div><div id="menu-grid"></div><div id="empty-state" class="hidden">No menus yet</div><button id="btn-add">Add</button>${['modal','users-modal','positions-modal','edit-user-modal','exit-modal','custom-confirm-modal','restricted-modal','settings-dialog','subscription-dialog','airport-master-dialog','central-master-dialog','subscription-lock','subscription-lock-title','subscription-lock-copy'].map(id=>'<div id="'+id+'" class="hidden"></div>').join('')}</div><script>
let currentUser=null,isAdmin=false,isSuper=false,isDataInitialized=false,dataGeneration=0,menuPreview=[],pendingMenuTap=null,menuLoadError=false,directoryStarted=false,directoryReady=false,allMenus=[],allUsers=[],stops=[],currentView='dashboard',gaReturning=false,licenseActive=false;
const auth={currentUser:null},subscriptionGate={isActive:()=>licenseActive,getState:()=>licenseActive?'active':'checking'};
const byId=id=>document.getElementById(id),menusRef='menus',usersRef='users',listeners={},query=(ref,w)=>ref+':'+w,where=(k,o,v)=>v;
const onSnapshot=(ref,opts,cb,err)=>{listeners[ref]={cb,err};return ()=>{delete listeners[ref]}};
const profileRecord=(p,id)=>({...p,id}),renderUsersList=()=>{},renderPositionsList=()=>{};
const gaRenderIcons=()=>{},showDashboard=()=>{currentView='dashboard'},checkAccess=m=>!!currentUser,menuImageSrc=v=>typeof v==='string'&&v.startsWith('data:image/png;base64,')?v:'',esc=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;'),gaIsInternalApp=u=>typeof u==='string'&&u.startsWith('https://hosted/'),httpUrl=u=>u;
window.opened=[];function gaOpenApp(u){if(licenseActive)opened.push(u)}function openSubmenu(m){opened.push(m.name)}function openEdit(m){opened.push('edit:'+m.name)}
${data}
${render}
${handler}
window.activate=(role='superadmin',id='A',active=true)=>{currentUser={id,role,position:'Pilot',division:'Rotary Wing',active:true};auth.currentUser={uid:id};isAdmin=role!=='user';isSuper=role==='superadmin';licenseActive=active;startData();renderMenus()};
window.confirmLicense=()=>{licenseActive=true;applySubscriptionState('active')};window.expireLicense=()=>{licenseActive=false;applySubscriptionState('expired')};
window.deliver=(rows,cache=false,ref='menus')=>listeners[ref].cb({metadata:{fromCache:cache,hasPendingWrites:false},docs:rows.map(r=>({id:r.id,data:()=>r}))});
window.fail=()=>listeners.menus.err({code:'permission-denied'});
window.cacheRecord=()=>previewStorage('readonly',s=>s.get('last'));
window.state=()=>({isDataInitialized,preview:menuPreview.length,usersStarted:!!listeners.users,menusStarted:!!listeners.menus,opened});
</script>`;
(async()=>{
 const server=http.createServer((req,res)=>{res.setHeader('Content-Type','text/html; charset=utf-8');res.end(fixture)});await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const browser=await chromium.launch({headless:true,args:['--no-sandbox']});try{
 const page=await browser.newPage();page.on('pageerror',e=>console.error('PAGE ERROR',e));const url='http://127.0.0.1:'+server.address().port;
 const rows=[{id:'f1',name:'Flight Release',url:'https://hosted/flight-release',image_url:'data:image/png;base64,iVBORw0KGgo=',parent_id:''},{id:'w1',name:'Weather Report',url:'https://hosted/weather',parent_id:''}];
 await page.goto(url);await page.evaluate(()=>activate());
 assert.equal(await page.locator('#menu-grid > *').count(),0);assert.equal(await page.locator('#menu-sync-status').textContent(),'Loading menus…');assert.equal((await page.evaluate(()=>state())).usersStarted,false);
 await page.evaluate(()=>deliver([],true));assert.equal(await page.locator('#empty-state').isVisible(),false);
 await page.evaluate(rows=>deliver(rows),rows);await page.getByText('Flight Release').waitFor();await page.waitForFunction(async()=>!!(await cacheRecord())?.tiles?.length);
 const record=await page.evaluate(()=>cacheRecord());assert.equal(record.tiles.length,2);assert.equal(record.tiles[0].url,undefined);assert.equal(record.tiles[0].allowed,undefined);
 await page.reload();await page.evaluate(()=>activate('superadmin','A',false));assert.equal(await page.locator('#menu-grid > *').count(),0);assert.equal((await page.evaluate(()=>state())).menusStarted,false);assert.equal(await page.locator('#menu-sync-status').textContent(),'Checking subscription…');
 await page.evaluate(()=>confirmLicense());await page.getByText('Flight Release').waitFor({timeout:1500});assert.equal((await page.evaluate(()=>state())).isDataInitialized,false);assert.equal(await page.locator('#menu-sync-status').textContent(),'Syncing menus…');
 await page.getByText('Flight Release').click();assert.deepEqual(await page.evaluate(()=>opened),[]);
 await page.evaluate(rows=>deliver(rows),rows);await page.waitForFunction(()=>opened.length===1);assert.deepEqual(await page.evaluate(()=>opened),['https://hosted/flight-release']);
 await page.reload();await page.evaluate(()=>activate());await page.getByText('Flight Release').click();await page.evaluate(rows=>deliver(rows.slice(1)),rows);assert.deepEqual(await page.evaluate(()=>opened),[]);assert.equal(await page.getByText('Flight Release').count(),0);await page.waitForFunction(async()=>(await cacheRecord())?.tiles?.length===1);
 await page.reload();await page.evaluate(()=>activate('superadmin','B'));await page.waitForTimeout(150);assert.equal(await page.locator('#menu-grid > *').count(),0);
 await page.reload();await page.evaluate(()=>activate('user','A'));await page.waitForTimeout(150);assert.equal(await page.locator('#menu-grid > *').count(),0);
 await page.reload();await page.evaluate(()=>activate());await page.getByText('Weather Report').waitFor();await page.evaluate(()=>fail());assert.equal(await page.locator('#menu-grid > *').count(),0);assert.equal(await page.getByText('Retry').isVisible(),true);assert.equal(await page.locator('#empty-state').isVisible(),false);
 await page.reload();await page.evaluate(()=>activate());await page.evaluate(rows=>deliver(rows),rows);await page.getByText('Flight Release').waitFor();await page.evaluate(()=>expireLicense());assert.equal(await page.locator('#menu-grid > *').count(),0);assert.deepEqual(await page.evaluate(()=>opened),[]);
 console.log('PASS menu-first startup, visual-only cache, account and role isolation, subscription confirmation and expiry, deleted menu blocked, retry, authoritative data and queued click');
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exit(1)});
