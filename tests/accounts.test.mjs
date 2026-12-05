import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {build} from 'esbuild';
import {JSDOM,VirtualConsole} from 'jsdom';
import {safeNext,safeCourseURL,escapeHTML,guestProgress} from '../assets/core.js';

const catalogue=JSON.parse(await readFile(new URL('../courses.json',import.meta.url),'utf8'));
const bundle=await build({entryPoints:[new URL('../assets/app.js',import.meta.url).pathname.replace(/^\/([A-Z]:)/,'$1')],bundle:true,write:false,format:'iife',plugins:[{name:'mock-account-service',setup(b){b.onResolve({filter:/^\.\/backend\.js$/},()=>({path:'backend',namespace:'test'}));b.onLoad({filter:/.*/,namespace:'test'},()=>({contents:'export async function connect(){return window.testStore}'}))}}]});
const code=bundle.outputFiles[0].text;
const verified={uid:'learner-one',email:'learner@example.test',emailVerified:true,displayName:'Learner'};
const courseId=catalogue.courses[0].id;
function service(options={}){
  const calls=[];let rows=options.rows||[],flags=[];
  const store={calls,user:verified,watchSession(fn){this.sessionChanged=fn},
    async overrides(){return flags},async profile(){calls.push(['profile']);return {name:'Learner One',email:verified.email,focus:''}},
    async isAdmin(){return false},async progress(){return rows},
    async setStatus(id,status){calls.push(['setStatus',id,status]);rows=[...rows.filter(r=>r.id!==id),{id,status}]},
    async removeCourse(id){calls.push(['removeCourse',id]);rows=rows.filter(r=>r.id!==id)},
    async saveProfile(name,focus){calls.push(['saveProfile',name,focus])},
    async importProgress(ids){calls.push(['importProgress',...ids]);rows.push(...ids.map(id=>({id,status:'completed'})))},
    async resetEmail(email){calls.push(['resetEmail',email])},
    async verifyReset(code){calls.push(['verifyReset',code]);return 'learner@example.test'},
    async confirmReset(code,password){calls.push(['confirmReset',code,password])},
    async verifyEmail(code){calls.push(['verifyEmail',code])},
    async login(email,password){calls.push(['login',email,password]);throw {code:'auth/invalid-credential'}},
    async signup(name,email,password){calls.push(['signup',name,email,password]);this.user={...verified,displayName:name,email,emailVerified:false}},
    async sendVerification(){calls.push(['sendVerification'])},async refresh(){},async logout(){this.user=null},
    async memberCount(){calls.push(['memberCount']);return 2},async members(){calls.push(['members']);return {rows:[],hasMore:false,cursor:null}},
    async updateOverride(id,changes){calls.push(['updateOverride',id,changes]);flags=[...flags.filter(r=>r.id!==id),{id,...changes}]},...options};
  return store;
}
async function settle(check){for(let i=0;i<60;i++){if(check())return;await new Promise(r=>setTimeout(r,5))}assert.ok(check(),'Expected UI state was not reached')}
async function open(t,path,store=service(),guest){
  const errors=[];const vc=new VirtualConsole();vc.on('jsdomError',error=>{if(!error.message.includes('navigation'))errors.push(error)});
  const dom=new JSDOM('<body data-page="account"><div id="app"></div><div id="app-toast"></div></body>',{url:'https://backprop.test'+path,runScripts:'outside-only',virtualConsole:vc});
  const w=dom.window;w.testStore=store;w.fetch=async()=>({ok:true,json:async()=>catalogue});
  if(guest)w.localStorage.setItem('backprop.v1',JSON.stringify(guest));
  w.eval(code);await settle(()=>w.document.querySelector('#app').children.length>0);
  t.after(()=>{w.close();assert.deepEqual(errors,[])});
  const $=s=>w.document.querySelector(s);
  return {w,$,store,submit:()=>$('#auth-form').dispatchEvent(new w.Event('submit',{bubbles:true,cancelable:true}))};
}
test('redirects and course links cannot execute script or leave the allowed app routes',()=>{
  for(const value of ['//evil.test','https://evil.test','javascript:alert(1)','/admin/../other','\\\\evil.test'])assert.equal(safeNext(value),'/dashboard');
  assert.equal(safeNext('/courses?track=mobile#courses'),'/courses?track=mobile#courses');
  assert.equal(safeCourseURL('javascript:alert(1)'),null);assert.equal(safeCourseURL('https://user:password@example.test'),null);
  assert.equal(escapeHTML('<img onerror="x">'),'&lt;img onerror=&quot;x&quot;&gt;');
  assert.deepEqual(guestProgress('{"known":1,"other":1,"fake":true}',new Set(['known','fake'])),['known']);
});
test('signup creates an unverified account and does not load private data',async t=>{
  const {store,$,submit}=await open(t,'/signup',service({user:null}));
  $('#name').value='New Learner';$('#email').value='new@example.test';$('#password').value='several unrelated words';submit();
  await settle(()=>!!$('#check-verified'));
  assert.equal(store.calls[0][0],'signup');assert.ok(!store.calls.some(c=>c[0]==='profile'));
  assert.match($('#app').textContent,/Verify your email/);
});
test('unverified users cannot open a dashboard',async t=>{
  const {store,$}=await open(t,'/dashboard',service({user:{...verified,emailVerified:false}}));
  assert.ok($('#check-verified'));assert.ok(!store.calls.some(c=>c[0]==='profile'));
});
test('login errors stay generic and allow another attempt',async t=>{
  const {$,submit}=await open(t,'/login',service({user:null}));$('#email').value='learner@example.test';$('#password').value='incorrect password';submit();
  await settle(()=>!$('#form-message').hidden);assert.match($('#form-message').textContent,/email or password is incorrect/);assert.equal($('[type=submit]').disabled,false);
});
test('password reset request does not reveal whether an account exists',async t=>{
  const {$,submit}=await open(t,'/forgot-password',service({user:null,async resetEmail(){throw {code:'auth/user-not-found'}}}));
  $('#email').value='unknown@example.test';submit();await settle(()=>!$('#form-message').hidden);assert.match($('#form-message').textContent,/If an account can receive/);
});
test('reset links validate before displaying a password form',async t=>{
  const {$}=await open(t,'/auth/action?mode=resetPassword&oobCode=expired',service({user:null,async verifyReset(){throw {code:'auth/expired-action-code'}}}));
  assert.equal($('#auth-form'),null);assert.match($('#app').textContent,/Request a new reset link/);
});
test('password confirmation mismatch never calls the backend; valid reset succeeds',async t=>{
  const {store,$,submit}=await open(t,'/reset-password?oobCode=test-reset',service({user:null}));
  $('#password').value='a new long password';$('#confirm-password').value='a different password';submit();await settle(()=>!$('#form-message').hidden);
  assert.match($('#form-message').textContent,/do not match/);assert.ok(!store.calls.some(c=>c[0]==='confirmReset'));
  $('#confirm-password').value='a new long password';submit();await settle(()=>!$('#auth-form'));
  assert.match($('#app').textContent,/Password updated/);assert.equal(store.calls.at(-1)[0],'confirmReset');
});
test('verification action applies the code',async t=>{
  const {store,$}=await open(t,'/auth/action?mode=verifyEmail&oobCode=test-verification',service({user:null}));
  assert.match($('#app').textContent,/Email verified/);assert.deepEqual(store.calls,[['verifyEmail','test-verification']]);
});
test('learner admin route is denied before admin queries',async t=>{
  const {store,$}=await open(t,'/admin');assert.match($('#app').textContent,/Admin access required/);
  assert.ok(!store.calls.some(c=>['members','memberCount'].includes(c[0])));assert.equal($('[href="/admin"]'),null);
});
test('dashboard persists a status change and supports removal',async t=>{
  const {w,store,$}=await open(t,'/dashboard',service({rows:[{id:courseId,status:'saved'}]}));
  const select=$('[data-course-status]');select.value='completed';select.dispatchEvent(new w.Event('change',{bubbles:true}));
  await settle(()=>$('#app').textContent.includes('1 of 1 saved courses complete'));
  assert.deepEqual(store.calls.find(c=>c[0]==='setStatus'),['setStatus',courseId,'completed']);
  $('[data-remove]').click();await settle(()=>$('#app').textContent.includes('Your next skill is waiting.'));
});
test('failed status write preserves the prior state',async t=>{
  const {w,$}=await open(t,'/dashboard',service({rows:[{id:courseId,status:'saved'}],async setStatus(){throw {code:'permission-denied'}}}));
  const select=$('[data-course-status]');select.value='completed';select.dispatchEvent(new w.Event('change',{bubbles:true}));
  await settle(()=>!select.disabled);assert.equal(select.value,'saved');assert.match($('#app').textContent,/0 of 1/);
});
test('browser progress import is opt-in and preserves existing account statuses',async t=>{
  const other=catalogue.courses[1].id;const {store,$}=await open(t,'/dashboard',service({rows:[{id:courseId,status:'learning'}]}),{[courseId]:1,[other]:1,unknown:1});
  assert.ok(!store.calls.some(c=>c[0]==='importProgress'));$('#import-progress').click();await settle(()=>!$('#import-progress'));
  assert.deepEqual([...store.calls.find(c=>c[0]==='importProgress')],['importProgress',other]);
});
test('admin can feature and hide real courses',async t=>{
  const {store,$}=await open(t,'/admin',service({async isAdmin(){return true}}));
  $('[data-field="featured"]').click();await settle(()=>store.calls.some(c=>c[0]==='updateOverride'));
  await settle(()=>$('[data-field="featured"]').textContent==='Unfeature');
  $('[data-field="hidden"]').click();await settle(()=>$('[data-field="hidden"]').textContent==='Show course');
  assert.equal(store.calls.filter(c=>c[0]==='updateOverride').length,2);
});
test('profile names render as text, including malicious markup',async t=>{
  const {$}=await open(t,'/dashboard',service({async profile(){return {name:'<img src=x onerror=alert(1)>',email:verified.email,focus:''}}}));
  assert.equal($('#app img[src="x"]'),null);assert.ok($('#app').textContent.includes('<img'));
});
test('account page clears private content when another tab changes the session',async t=>{
  const {store,$}=await open(t,'/dashboard');store.sessionChanged(null);assert.equal($('#app').textContent,'Updating your session…');
});
test('missing backend cannot pretend signup or saved progress works',async t=>{
  const {$}=await open(t,'/signup',null);assert.match($('#app').textContent,/not available yet/);assert.equal($('#auth-form'),null);
});
