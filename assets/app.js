import {connect} from './backend.js';
import {escapeHTML as e,FREE,STATUSES,safeNext,safeCourseURL,mergeCatalog,summarizeProgress,guestProgress} from './core.js';
import {authError} from './core.js';

const $=s=>document.querySelector(s),page=document.body.dataset.page;
const params=new URLSearchParams(location.search),route=location.pathname.replace(/\/$/,'')||'/';
let store=null,base=null,data=null,profile=null,admin=false,progress=[],overrides=[],activeTab='all',adminTab='catalogue',adminPage=0,adminSearch='',memberCursor=null,memberRows=[];
const brand=()=>'<a class="brand" href="/"><img src="/logo.svg" alt="">Backprop<span>.school</span></a>';
const toast=text=>{const el=$('#app-toast');if(!el)return;el.textContent=text;el.classList.add('show');clearTimeout(toast.timer);toast.timer=setTimeout(()=>el.classList.remove('show'),4500)};
const message=(text,success=false)=>{const el=$('#form-message');if(!el)return;el.textContent=text;el.className='form-message'+(success?' success':'');el.hidden=false;el.focus()};
const messageBox=()=>'<p id="form-message" class="form-message" role="alert" tabindex="-1" hidden></p>';
const input=(name,label,type='text',extra='')=>`<div class="field"><label for="${name}">${label}</label>${type==='password'?'<div class="password-field">':''}<input id="${name}" name="${name}" type="${type}" required ${extra}>${type==='password'?`<button type="button" data-show-password="${name}" aria-label="Show password">Show</button></div>`:''}</div>`;
const next=()=>safeNext(params.get('next'));
function headerAccount(){document.querySelectorAll('[data-account-nav]').forEach(el=>{el.innerHTML=store?.user?.emailVerified?`<a href="/courses">Courses</a><a class="button button-small" href="/dashboard">My dashboard</a>`:'<a href="/login">Log in</a><a class="button button-small" href="/signup">Get started</a>'})}
function authLayout(title,subtitle,content){
  document.title=title+' · Backprop';
  $('#app').innerHTML=`<div class="auth-layout"><aside class="auth-story">${brand()}<div><span class="orbital-mark" aria-hidden="true">✳</span><h2>Good things take learning.</h2><p>Find your next skill. Keep your best resources together. Make progress, one course at a time.</p></div><small>992 resources. A journey that's yours.</small></aside><main id="main" class="auth-main"><div class="auth-box"><div class="mobile-brand">${brand()}</div><a class="auth-top-link" href="/">Back to Backprop</a><h1>${e(title)}</h1><p>${e(subtitle)}</p>${content}</div></main></div>`;
}
function unavailable(){authLayout('Accounts are being prepared','You can still explore the full course catalogue.',`<div class="notice"><p>Account registration and saved progress are not available yet. Please check back soon.</p></div><a class="button" href="/courses">Browse courses</a>`)}
function renderVerify(error=''){
  authLayout('Check your inbox','Verify your email address to open your dashboard.',`<div class="notice"><p>We sent a verification link to <b>${e(store.user.email)}</b>. Open it, then return here.</p></div>${messageBox()}<button class="button form-submit" id="check-verified">I've verified my email</button><button class="button button-light form-submit" id="resend">Send another verification email</button><p class="auth-bottom"><button class="save-course" data-signout>Use a different account</button></p>`);
  if(error)message(error);
  $('#check-verified').onclick=async event=>{const b=event.currentTarget;b.disabled=true;try{await store.refresh();if(store.user.emailVerified)location.assign(next());else message('The email is not verified yet. Open the link in your inbox first.')}catch(err){message(authError(err))}finally{b.disabled=false}};
  $('#resend').onclick=async event=>{const b=event.currentTarget;b.disabled=true;try{await store.sendVerification();message('A new verification email has been requested. Check your inbox and spam folder.',true)}catch(err){message(authError(err))}finally{setTimeout(()=>{b.disabled=false},30000)}};
}
function renderAuth(mode){
  const signup=mode==='signup',forgot=mode==='forgot-password',reset=mode==='reset-password';
  const title=signup?'Your next chapter.':forgot?'Forgot your password?':reset?'Choose a new password':'Welcome back.';
  const subtitle=signup?'Create your free Backprop account.':forgot?'Enter your email and we’ll send a reset link.':reset?'Use a strong password you haven’t used elsewhere.':'Pick up where you left off.';
  authLayout(title,subtitle,`<form id="auth-form">${signup?input('name','Your name','text','autocomplete="name" maxlength="80"'):''}${!reset?input('email','Email address','email','autocomplete="email" maxlength="254"'):''}${!forgot?input('password',reset?'New password':'Password','password',`autocomplete="${signup||reset?'new-password':'current-password'}" ${signup||reset?'minlength="12"':''} maxlength="128"`):''}${signup||reset?'<p class="fine-print">Use at least 12 characters. A few unrelated words work well.</p>':''}${reset?input('confirm-password','Confirm new password','password','autocomplete="new-password" minlength="12" maxlength="128"'):''}${!signup&&!forgot&&!reset?'<a class="form-link" href="/forgot-password">Forgot password?</a>':''}${messageBox()}<button class="button form-submit" type="submit">${signup?'Create account':forgot?'Send reset link':reset?'Update password':'Log in'}</button>${signup?'<p class="auth-privacy">We use your email for account access and recovery. Read our <a class="text-link" href="/privacy">privacy information</a>. Courses are provided by third parties.</p>':''}</form><p class="auth-bottom">${signup?'Already have an account? <a class="text-link" href="/login">Log in</a>':forgot||reset?'<a class="text-link" href="/login">Back to login</a>':'New to Backprop? <a class="text-link" href="/signup">Create an account</a>'}</p>`);
  if(params.has('verified'))message('If you verified your email, log in to continue.',true);
  if(params.has('reset'))message('Your password has been reset. Log in with your new password.',true);
  $('#auth-form').onsubmit=async event=>{
    event.preventDefault();const form=event.currentTarget,button=form.querySelector('button[type=submit]'),fields=new FormData(form);
    const email=String(fields.get('email')||'').trim(),password=String(fields.get('password')||'');button.disabled=true;button.textContent='Please wait…';
    try{
      if(reset){if(password!==fields.get('confirm-password')){message('The passwords do not match.');return}await store.confirmReset(params.get('oobCode'),password);authLayout('Password updated','You can now log in with your new password.','<a class="button form-submit" href="/login">Back to login</a>');return}
      if(forgot){try{await store.resetEmail(email)}catch(err){if(err.code!=='auth/user-not-found')throw err}message('If an account can receive a reset email at that address, a link is on its way. Check your inbox and spam folder.',true);return}
      if(signup){try{await store.signup(String(fields.get('name')).trim(),email,password)}catch(err){if(store.user&&!store.user.emailVerified){renderVerify('Your account was created, but the verification email could not be sent. Try sending it again.');return}throw err}renderVerify();return}
      await store.login(email,password);if(!store.user.emailVerified){renderVerify();return}location.assign(next());
    }catch(err){message(authError(err))}finally{button.disabled=false;button.textContent=signup?'Create account':forgot?'Send reset link':reset?'Update password':'Log in'}
  };
}
function workspace(title,content){
  document.title=title+' · Backprop';const name=profile?.name||store.user.displayName||'Learner';
  $('#app').innerHTML=`<div class="workspace"><aside class="sidebar">${brand()}<nav class="side-nav" aria-label="Account navigation"><a class="${route==='/dashboard'?'active':''}" href="/dashboard">My dashboard</a><a href="/courses">Explore courses</a><a href="/courses?track=fde#courses">FDE learning path</a><a class="${route==='/settings'?'active':''}" href="/settings">Account settings</a>${admin?`<a class="${route==='/admin'?'active':''}" href="/admin">Admin panel</a>`:''}</nav><div class="sidebar-bottom"><span class="user-avatar">${e(name.charAt(0).toUpperCase())}</span><small>${e(name)}<br>${e(store.user.email)}</small><button data-signout>Log out</button></div></aside><main id="main" class="workspace-main"><div class="workspace-top"><span>YOUR LEARNING SPACE</span><div><a href="/courses" class="button button-light button-small">Explore courses</a> <button class="save-course" data-signout>Log out</button></div></div>${content}</main></div>`;
}
function learningRow(row){
  const course=data.courses.find(c=>c.id===row.id);if(!course)return `<article class="learning-row"><h3>Course currently unavailable</h3><p class="fine-print">Your saved progress is retained.</p><button class="save-course" data-remove="${e(row.id)}">Remove from my list</button></article>`;
  const url=safeCourseURL(course.url);
  return `<article class="learning-row"><span class="badge">${e(data.platforms[course.platform].name)}</span><h3>${e(course.name)}</h3><div class="row-actions">${url?`<a class="button button-light button-small" href="${e(url)}" target="_blank" rel="noopener noreferrer">Open course</a>`:''}<label class="fine-print" for="status-${e(row.id)}">Status</label><select id="status-${e(row.id)}" data-course-status="${e(row.id)}">${STATUSES.map(s=>`<option value="${s}" ${row.status===s?'selected':''}>${{saved:'Saved',learning:'Learning',completed:'Completed'}[s]}</option>`).join('')}</select><button class="remove-course" data-remove="${e(row.id)}">Remove</button></div></article>`;
}
function renderDashboard(){
  const stats=summarizeProgress(progress),shown=progress.filter(r=>activeTab==='all'||r.status===activeTab),percent=stats.total?Math.round(stats.completed/stats.total*100):0;
  let guest=[];try{guest=guestProgress(localStorage.getItem('backprop.v1'),new Set(base.courses.map(c=>c.id))).filter(id=>!progress.some(p=>p.id===id))}catch{}
  workspace('My dashboard',`<p class="eyebrow">MAKE ROOM FOR WHAT'S NEXT</p><h1>Welcome, ${e((profile.name||'learner').split(' ')[0])}.</h1><p class="workspace-intro">A little progress today makes tomorrow easier.</p><div class="stats-grid"><div class="stat-card"><b>${stats.saved}</b><span>Saved for later</span></div><div class="stat-card"><b>${stats.learning}</b><span>Currently learning</span></div><div class="stat-card"><b>${stats.completed}</b><span>Completed</span></div></div>${guest.length?`<div class="notice"><p>You have ${guest.length} completed courses saved in this browser. Add them to this account only if they are yours.</p><button class="button button-small" id="import-progress">Import my browser progress</button></div>`:''}<div class="dashboard-columns"><section><h2 style="font-size:1.5rem">Your learning list</h2><div class="tabs" role="group" aria-label="Filter saved courses">${['all',...STATUSES].map(t=>`<button class="${activeTab===t?'active':''}" data-progress-tab="${t}" aria-pressed="${activeTab===t}">${{all:'All courses',saved:'Saved',learning:'Learning',completed:'Completed'}[t]}</button>`).join('')}</div>${shown.length?shown.map(learningRow).join(''):`<div class="empty-state"><h2>${stats.total?'Nothing here yet.':'Your next skill is waiting.'}</h2><p>${stats.total?'Choose another tab or add a course from the catalogue.':'Save your first course to start a learning list that stays with you.'}</p><a class="button" href="/courses">Find a course</a></div>`}</section><aside class="dashboard-aside"><div class="panel-card focus-card"><h2>Choose your focus</h2><p>A direction helps you decide what to learn next.</p><label class="fine-print" for="learning-focus">Learning path</label><select class="search-field" id="learning-focus"><option value="">Explore everything</option>${Object.entries(data.tracks).map(([k,v])=>`<option value="${e(k)}" ${profile.focus===k?'selected':''}>${e(v.name)}</option>`).join('')}</select><button class="button button-small" id="save-focus">Save focus</button>${profile.focus?`<p style="margin-top:15px"><a class="text-link" href="/courses?track=${encodeURIComponent(profile.focus)}#courses">Explore this path</a></p>`:''}</div><div class="panel-card"><h2>Keep moving forward</h2><div class="progress-ring" style="--progress:${percent}%"><div>${percent}%</div></div><p class="progress-caption">${stats.completed} of ${stats.total} saved courses complete.</p><p class="fine-print">Your progress is self-reported. Provider certificates are earned separately.</p></div></aside></div>`);
  $('#save-focus').onclick=async event=>{const b=event.currentTarget;b.disabled=true;try{const focus=$('#learning-focus').value;await store.saveProfile(profile.name,focus);profile.focus=focus;renderDashboard();toast('Your learning focus is saved.')}catch(err){toast(authError(err));b.disabled=false}};
  if($('#import-progress'))$('#import-progress').onclick=async event=>{const b=event.currentTarget;b.disabled=true;try{await store.importProgress(guest);progress=await store.progress();renderDashboard();toast('Browser progress added to your account.')}catch(err){toast(authError(err));b.disabled=false}};
}
function renderSettings(){
  workspace('Account settings',`<h1>Account settings</h1><p class="workspace-intro">A few details to make this space yours.</p><section class="panel-card settings-panel"><h2>Your profile</h2><form id="profile-form">${input('profile-name','Name','text',`value="${e(profile.name)}" maxlength="80" autocomplete="name"`)}<div class="field"><label>Email address</label><p>${e(store.user.email)} <span class="badge badge-green">Verified</span></p></div>${messageBox()}<button class="button" type="submit">Save profile</button></form></section><section class="panel-card settings-panel"><h2>Password and security</h2><p>We’ll email a link so you can choose a new password securely.</p><button class="button button-light" id="settings-reset">Send password reset email</button></section><section class="panel-card settings-panel"><h2>Your learning data</h2><p>Download a copy of your profile and saved course progress.</p><button class="button button-light" id="export-progress">Download my data</button></section>`);
  $('#profile-form').onsubmit=async event=>{event.preventDefault();const b=event.currentTarget.querySelector('button');b.disabled=true;try{const name=$('#profile-name').value.trim();if(!name){message('Please enter your name.');return}await store.saveProfile(name,profile.focus);profile.name=name;message('Your profile has been saved.',true)}catch(err){message(authError(err))}finally{b.disabled=false}};
  $('#settings-reset').onclick=async event=>{const b=event.currentTarget;b.disabled=true;try{await store.resetEmail(store.user.email);toast('Password reset email requested. Check your inbox.')}catch(err){toast(authError(err))}finally{setTimeout(()=>b.disabled=false,30000)}};
  $('#export-progress').onclick=()=>{const blob=new Blob([JSON.stringify({profile:{name:profile.name,email:profile.email,focus:profile.focus},courses:progress.map(p=>({id:p.id,status:p.status}))},null,2)],{type:'application/json'});const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='backprop-learning.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)};
}
async function renderAdmin(){
  const count=await store.memberCount(),filtered=base.courses.filter(c=>[c.name,base.platforms[c.platform].name,c.id].join(' ').toLowerCase().includes(adminSearch.toLowerCase())),pages=Math.max(1,Math.ceil(filtered.length/25));adminPage=Math.min(adminPage,pages-1);
  const byId=new Map(overrides.map(o=>[o.id,o]));
  workspace('Admin panel',`<p class="eyebrow">BACKPROP ADMINISTRATION</p><h1>Make learning easier to find.</h1><p class="workspace-intro">Manage the catalogue and view registered learner profiles.</p><div class="stats-grid"><div class="stat-card"><b>${base.courses.length}</b><span>Catalogue resources</span></div><div class="stat-card"><b>${count}</b><span>Learner profiles</span></div><div class="stat-card"><b>${overrides.filter(o=>o.featured&&!o.hidden).length}</b><span>Featured courses</span></div></div><div class="tabs"><button class="${adminTab==='catalogue'?'active':''}" data-admin-tab="catalogue">Course management</button><button class="${adminTab==='learners'?'active':''}" data-admin-tab="learners">Learner directory</button></div>${adminTab==='catalogue'?`<form id="admin-search" class="admin-tools"><input class="search-field" id="admin-query" type="search" aria-label="Search course management" placeholder="Search courses, providers or IDs" value="${e(adminSearch)}"><button class="button button-small">Search</button></form><p class="fine-print">Featuring changes the landing-page selection. Hiding removes a course from public browsing while keeping saved progress. Changes are recorded in the admin log.</p><div class="table-wrap"><table><thead><tr><th>Course</th><th>Provider</th><th>Featured</th><th>Visibility</th></tr></thead><tbody>${filtered.slice(adminPage*25,adminPage*25+25).map(c=>{const o=byId.get(c.id)||{};return `<tr><td><b>${e(c.name)}</b><br><small>${e(c.id)}</small></td><td>${e(base.platforms[c.platform].name)}</td><td><button class="button button-light button-small" data-admin-course="${e(c.id)}" data-field="featured" data-value="${!o.featured}" aria-label="${o.featured?'Unfeature':'Feature'} ${e(c.name)}">${o.featured?'Unfeature':'Feature'}</button></td><td><button class="button button-light button-small" data-admin-course="${e(c.id)}" data-field="hidden" data-value="${!o.hidden}" aria-label="${o.hidden?'Show':'Hide'} ${e(c.name)}">${o.hidden?'Show course':'Hide course'}</button></td></tr>`}).join('')||'<tr><td colspan="4">No courses match your search.</td></tr>'}</tbody></table></div><div class="admin-page-controls"><button class="button button-light button-small" data-admin-page="-1" ${adminPage===0?'disabled':''}>Previous</button><span>Page ${adminPage+1} of ${pages}</span><button class="button button-light button-small" data-admin-page="1" ${adminPage===pages-1?'disabled':''}>Next</button></div>`:`<p class="fine-print">Profiles are created when verified learners first open their dashboard. Passwords and private course progress are not shown here.</p><div class="table-wrap"><table><thead><tr><th>Name</th><th>Email</th><th>Learning focus</th></tr></thead><tbody>${memberRows.map(m=>`<tr><td>${e(m.name||'Learner')}</td><td>${e(m.email)}</td><td>${e(data.tracks[m.focus]?.name||'Not selected')}</td></tr>`).join('')||'<tr><td colspan="3">No learner profiles yet.</td></tr>'}</tbody></table></div><button class="button button-light" id="load-members" style="margin-top:20px" ${!memberCursor?'disabled':''}>Load more learners</button>`}`);
  if($('#admin-search'))$('#admin-search').onsubmit=async event=>{event.preventDefault();adminSearch=$('#admin-query').value;adminPage=0;try{await renderAdmin()}catch(err){toast(authError(err))}};
  if($('#load-members'))$('#load-members').onclick=async event=>{const b=event.currentTarget;b.disabled=true;try{await loadMembers(false);await renderAdmin()}catch(err){toast(authError(err));b.disabled=false}};
}
async function loadMembers(reset=true){const result=await store.members(reset?null:memberCursor);memberRows=reset?result.rows:[...memberRows,...result.rows];memberCursor=result.hasMore?result.cursor:null}
function courseTile(c){return `<article class="course-tile"><span class="tile-provider">${e(data.platforms[c.platform].name)}</span><h3><a href="${e(safeCourseURL(c.url)||'/courses')}">${e(c.name)}</a></h3><p>${e(c.why)}</p><div class="tile-meta"><span class="badge badge-green">${FREE.includes(c.cost)?'Free learning':e(data.costs[c.cost])}</span><span class="badge">${e(c.resource_type||'Learning resource')}</span></div><div class="tile-actions"><a href="${e(safeCourseURL(c.url)||'/courses')}">View resource</a><button class="save-course" data-save-course="${e(c.id)}">Save course</button></div></article>`}
function renderLanding(){
  for(const [key,val] of Object.entries({courses:data.courses.length,free:data.courses.filter(c=>FREE.includes(c.cost)).length,providers:Object.keys(data.platforms).length}))document.querySelectorAll(`[data-stat="${key}"]`).forEach(el=>el.textContent=val);
  const keys=['mobile','backend','frontend','architecture','cybersecurity','aie'];
  $('#landing-paths').innerHTML=keys.map((key,i)=>`<a class="path-row" href="/courses?track=${key}#courses"><span class="path-symbol">${['◫','⌘','▤','◇','◎','✳'][i]}</span><div><h3>${e(data.tracks[key].name)}</h3><p>${e(data.tracks[key].blurb)}</p></div><span>${data.courses.filter(c=>c.tracks.includes(key)).length} resources</span></a>`).join('');
  const featured=data.courses.filter(c=>c.featured),fallback=['mobile-android-basics','fde-python','security-cs50'];
  $('#featured-courses').innerHTML=(featured.length?featured.slice(0,6):fallback.map(id=>data.courses.find(c=>c.id===id)).filter(Boolean)).map(courseTile).join('');
}
async function saveCourse(id){
  if(!store?.user){location.assign('/signup?next=%2Fcourses');return}
  if(!store.user.emailVerified){location.assign('/login');return}
  if(!data.courses.some(c=>c.id===id))throw new Error('Unknown course');
  if(progress.some(p=>p.id===id)){toast('This course is already in your dashboard.');return}
  await store.setStatus(id,'saved');progress.push({id,status:'saved'});toast('Course saved to your dashboard.');
}
async function accountPage(){
  if(!store){unavailable();return}
  if(route==='/auth/action'||route==='/reset-password'){
    if(params.get('mode')==='verifyEmail'){try{await store.verifyEmail(params.get('oobCode'));authLayout('Email verified','Your account is ready. Log in to start learning.','<a class="button form-submit" href="/login">Log in</a>')}catch(err){authLayout('This link needs a refresh',authError(err),'<a class="button" href="/login">Return to login</a>')}return}
    try{await store.verifyReset(params.get('oobCode')||'');renderAuth('reset-password')}catch(err){authLayout('Request a new reset link',authError(err),'<a class="button form-submit" href="/forgot-password">Request another link</a>')}return;
  }
  if(['login','signup','forgot-password'].includes(route.slice(1))){if(route==='/forgot-password'){renderAuth('forgot-password');return}if(store.user){if(!store.user.emailVerified){renderVerify();return}location.replace(next());return}renderAuth(route.slice(1));return}
  if(!store.user){location.replace('/login?next='+encodeURIComponent(route));return}
  if(!store.user.emailVerified){renderVerify();return}
  profile=await store.profile();admin=await store.isAdmin();progress=await store.progress();
  if(route==='/admin'){if(!admin){workspace('Restricted access','<div class="empty-state"><h1>Admin access required.</h1><p>This account does not have permission to manage Backprop.</p><a class="button" href="/dashboard">Go to my dashboard</a></div>');return}await renderAdmin();return}
  if(route==='/settings')renderSettings();else renderDashboard();
}
document.addEventListener('click',async event=>{
  const show=event.target.closest('[data-show-password]');if(show){const field=document.getElementById(show.dataset.showPassword),visible=field.type==='password';field.type=visible?'text':'password';show.textContent=visible?'Hide':'Show';show.setAttribute('aria-label',visible?'Hide password':'Show password');return}
  const button=event.target.closest('[data-signout],[data-save-course],[data-remove],[data-progress-tab],[data-admin-tab],[data-admin-course],[data-admin-page]');if(!button)return;
  event.preventDefault();button.disabled=true;
  try{
    if(button.hasAttribute('data-signout')){await store.logout();location.assign('/login');return}
    if(button.dataset.saveCourse){await saveCourse(button.dataset.saveCourse);return}
    if(button.dataset.remove){await store.removeCourse(button.dataset.remove);progress=progress.filter(p=>p.id!==button.dataset.remove);renderDashboard();toast('Removed from your learning list.');return}
    if(button.dataset.progressTab){activeTab=button.dataset.progressTab;renderDashboard();return}
    if(button.dataset.adminTab){adminTab=button.dataset.adminTab;if(adminTab==='learners')await loadMembers();await renderAdmin();return}
    if(button.dataset.adminCourse){await store.updateOverride(button.dataset.adminCourse,{[button.dataset.field]:button.dataset.value==='true'});overrides=await store.overrides();data=mergeCatalog(base,overrides);await renderAdmin();toast('Catalogue updated.');return}
    if(button.dataset.adminPage){adminPage+=Number(button.dataset.adminPage);await renderAdmin()}
  }catch(err){toast(authError(err))}finally{button.disabled=false}
});
document.addEventListener('change',async event=>{const id=event.target.dataset.courseStatus;if(!id)return;const value=event.target.value,previous=progress.find(p=>p.id===id)?.status;event.target.disabled=true;try{await store.setStatus(id,value);progress=progress.map(p=>p.id===id?{...p,status:value}:p);renderDashboard();toast('Progress saved.')}catch(err){event.target.value=previous;event.target.disabled=false;toast(authError(err))}});

async function boot(){
  if(page==='landing'&&['track','catalog','provider','technology'].some(k=>params.has(k))){location.replace('/courses'+location.search+'#courses');return}
  try{
    const [response,connection]=await Promise.all([fetch('/courses.json'),connect().catch(()=>null)]);
    if(!response.ok)throw new Error('Catalogue unavailable');base=await response.json();store=connection;
    if(store&&(page!=='account'||['/dashboard','/settings','/admin'].includes(route))){
      const session=user=>user?user.uid+':'+user.emailVerified:'';
      const initialSession=session(store.user);
      store.watchSession(user=>{if(session(user)!==initialSession){if($('#app'))$('#app').textContent='Updating your session…';location.reload()}});
    }
    if(store){try{overrides=await store.overrides()}catch{if(page==='account')throw new Error('Account data unavailable');toast('Some account features are temporarily unavailable.')}}
    data=mergeCatalog(base,overrides);headerAccount();
    if(page==='landing'){renderLanding();if(store?.user?.emailVerified)progress=await store.progress()}
    else if(page==='account')await accountPage();
    else if(page==='catalogue'){
      if(store?.user?.emailVerified)progress=await store.progress();
      window.Backprop={user:store?.user?.emailVerified?store.user:null,overrides,
        async setCourseStatus(id,complete){await store.setStatus(id,complete?'completed':'learning');progress=progress.filter(p=>p.id!==id);progress.push({id,status:complete?'completed':'learning'})},
        completed:()=>Object.fromEntries(progress.filter(p=>p.status==='completed').map(p=>[p.id,1]))};
      window.dispatchEvent(new Event('backprop:ready'));
    }
  }catch(err){
    if(page==='account')authLayout('We couldn’t load your account','Your data has not been changed. Please try again.',`<button class="button" id="retry-account">Try again</button> <a class="text-link" href="/courses">Browse courses</a>`);
    else if($('#featured-courses'))$('#featured-courses').innerHTML='<p>Courses are temporarily unavailable. <a class="text-link" href="/courses">Open the catalogue</a>.</p>';
    if($('#retry-account'))$('#retry-account').onclick=()=>location.reload();
  }
}
boot();
