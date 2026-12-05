export const escapeHTML=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const FREE=['free','freecert','audit','beta'];
export const STATUSES=['saved','learning','completed'];
export function safeNext(value){
  try{const u=new URL(value||'/dashboard','https://backprop.invalid');return u.origin==='https://backprop.invalid'&&['/dashboard','/courses','/settings','/admin'].includes(u.pathname)?u.pathname+u.search+u.hash:'/dashboard'}catch{return '/dashboard'}
}
export function safeCourseURL(value){try{const u=new URL(value);return u.protocol==='https:'&&!u.username&&!u.password?u.href:null}catch{return null}}
export function validCourseId(id){return typeof id==='string'&&/^[a-zA-Z0-9_-]{1,100}$/.test(id)}
export function summarizeProgress(rows){return {saved:rows.filter(r=>r.status==='saved').length,learning:rows.filter(r=>r.status==='learning').length,completed:rows.filter(r=>r.status==='completed').length,total:rows.length}}
export function mergeCatalog(base,overrides=[]){const byId=new Map(overrides.map(o=>[o.id,o]));return {...base,courses:base.courses.filter(c=>!byId.get(c.id)?.hidden).map(c=>({...c,featured:!!byId.get(c.id)?.featured}))}}
export function authError(error){
  const c=error?.code||'';
  if(['auth/invalid-credential','auth/wrong-password','auth/user-not-found','auth/invalid-login-credentials'].includes(c))return 'The email or password is incorrect. Please try again.';
  if(c==='auth/email-already-in-use')return 'Unable to create this account. Try signing in or resetting your password.';
  if(c==='auth/weak-password'||c==='auth/password-does-not-meet-requirements')return 'Use at least 12 characters for your password.';
  if(c==='auth/invalid-email')return 'Enter a valid email address.';
  if(c==='auth/too-many-requests')return 'Too many attempts. Please wait a few minutes and try again.';
  if(['auth/expired-action-code','auth/invalid-action-code'].includes(c))return 'This link has expired or has already been used. Request a new email.';
  if(c==='auth/network-request-failed')return 'Check your internet connection and try again.';
  if(c==='permission-denied')return 'You do not have permission to make this change. Check that your email is verified.';
  return 'We could not complete that request. Please try again shortly.';
}
export function guestProgress(raw,knownIds){try{const d=JSON.parse(raw||'{}');if(!d||Array.isArray(d)||typeof d!=='object')return [];return Object.keys(d).filter(id=>d[id]===1&&knownIds.has(id)&&validCourseId(id))}catch{return []}}
