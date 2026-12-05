import {before,after,beforeEach,test} from 'node:test';
import {readFile} from 'node:fs/promises';
import {initializeTestEnvironment,assertFails,assertSucceeds} from '@firebase/rules-unit-testing';
import {doc,setDoc,getDoc,getDocs,deleteDoc,collection,serverTimestamp,writeBatch,setLogLevel} from 'firebase/firestore';

let env;
setLogLevel('silent');
before(async()=>{env=await initializeTestEnvironment({projectId:'demo-backprop',firestore:{rules:await readFile(new URL('../firestore.rules',import.meta.url),'utf8')}})});
after(async()=>{await env?.cleanup()});
beforeEach(async()=>{
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async ctx=>{
    await setDoc(doc(ctx.firestore(),'adminAccess/admin@example.test'),{enabled:true});
    await setDoc(doc(ctx.firestore(),'userProfiles/other'),{name:'Other learner',email:'other@example.test',focus:'',createdAt:serverTimestamp(),updatedAt:serverTimestamp()});
    await setDoc(doc(ctx.firestore(),'courseProgress/other/courses/test-course'),{status:'saved',updatedAt:serverTimestamp()});
  });
});
const user=(uid='learner',verified=true,email=uid+'@example.test')=>env.authenticatedContext(uid,{email,email_verified:verified}).firestore();
const admin=()=>user('admin',true,'Admin@example.test');
const profile=(changes={})=>({name:'Learner',email:'learner@example.test',focus:'mobile',createdAt:serverTimestamp(),updatedAt:serverTimestamp(),...changes});
const progress=(changes={})=>({status:'learning',updatedAt:serverTimestamp(),...changes});

test('anonymous users can browse overrides but cannot read learner or admin records',async()=>{
  const db=env.unauthenticatedContext().firestore();
  await assertSucceeds(getDocs(collection(db,'catalogOverrides')));
  await assertFails(getDoc(doc(db,'userProfiles/other')));
  await assertFails(getDocs(collection(db,'userProfiles')));
  await assertFails(getDoc(doc(db,'adminAccess/admin@example.test')));
  await assertFails(getDoc(doc(db,'courseProgress/other/courses/test-course')));
});
test('unverified email cannot create a profile or save progress',async()=>{
  const db=user('learner',false);
  await assertFails(setDoc(doc(db,'userProfiles/learner'),profile()));
  await assertFails(setDoc(doc(db,'courseProgress/learner/courses/test-course'),progress()));
});
test('verified learner can create, read and edit only their own profile',async()=>{
  const db=user(),ref=doc(db,'userProfiles/learner');
  await assertSucceeds(setDoc(ref,profile()));await assertSucceeds(getDoc(ref));
  await assertSucceeds(setDoc(ref,{name:'Updated',focus:'backend',updatedAt:serverTimestamp()},{merge:true}));
  await assertFails(getDoc(doc(db,'userProfiles/other')));
  await assertFails(getDocs(collection(db,'userProfiles')));
  await assertFails(setDoc(doc(db,'userProfiles/other'),profile()));
});
test('profile validation prevents identity changes, injected roles and oversized fields',async()=>{
  const db=user(),ref=doc(db,'userProfiles/learner');
  await assertFails(setDoc(ref,profile({email:'admin@example.test'})));
  await assertFails(setDoc(ref,profile({role:'admin'})));
  await assertFails(setDoc(ref,profile({name:'x'.repeat(81)})));
  await assertFails(setDoc(ref,profile({focus:'x'.repeat(51)})));
  await assertSucceeds(setDoc(ref,profile()));
  await assertFails(setDoc(ref,{createdAt:serverTimestamp(),updatedAt:serverTimestamp()},{merge:true}));
  await assertFails(deleteDoc(ref));
});
test('progress supports saves, changes and removal for its verified owner',async()=>{
  const db=user(),ref=doc(db,'courseProgress/learner/courses/test-course');
  await assertSucceeds(setDoc(ref,progress()));await assertSucceeds(getDoc(ref));
  await assertSucceeds(setDoc(ref,progress({status:'completed'})));
  await assertSucceeds(getDocs(collection(db,'courseProgress/learner/courses')));
  await assertSucceeds(deleteDoc(ref));
});
test('learners cannot read, write or remove another learner’s progress',async()=>{
  const db=user(),ref=doc(db,'courseProgress/other/courses/test-course');
  await assertFails(getDoc(ref));await assertFails(setDoc(ref,progress()));await assertFails(deleteDoc(ref));
});
test('progress rejects invalid IDs, status, fields and client timestamps',async()=>{
  const db=user(),ref=doc(db,'courseProgress/learner/courses/test-course');
  await assertFails(setDoc(ref,progress({status:'certified'})));
  await assertFails(setDoc(ref,progress({admin:true})));
  await assertFails(setDoc(ref,progress({updatedAt:new Date(0)})));
  await assertFails(setDoc(doc(db,'courseProgress/learner/courses/invalid id'),progress()));
});
test('no client can promote itself or enumerate admin access records',async()=>{
  const db=user();await assertSucceeds(getDoc(doc(db,'adminAccess/learner@example.test')));
  await assertFails(setDoc(doc(db,'adminAccess/learner@example.test'),{enabled:true}));
  await assertFails(getDocs(collection(db,'adminAccess')));
  await assertFails(setDoc(doc(admin(),'adminAccess/learner@example.test'),{enabled:true}));
});
test('verified allowlisted admin can read profiles but not private course progress',async()=>{
  const db=admin();await assertSucceeds(getDocs(collection(db,'userProfiles')));
  await assertSucceeds(getDoc(doc(db,'userProfiles/other')));
  await assertFails(getDoc(doc(db,'courseProgress/other/courses/test-course')));
  await assertFails(setDoc(doc(db,'userProfiles/other'),profile()));
});
test('allowlisted admin still requires verified email',async()=>{
  const db=user('admin',false,'admin@example.test');await assertFails(getDocs(collection(db,'userProfiles')));
  await assertFails(setDoc(doc(db,'catalogOverrides/test-course'),{hidden:true,featured:false,updatedBy:'admin',updatedAt:serverTimestamp()}));
});
test('learner cannot change the public catalogue or forge an admin audit event',async()=>{
  const db=user();await assertFails(setDoc(doc(db,'catalogOverrides/test-course'),{hidden:true,featured:false,updatedBy:'learner',updatedAt:serverTimestamp()}));
  await assertFails(setDoc(doc(db,'adminAudit/test'),{courseId:'test-course',action:'hidden',actor:'learner',createdAt:serverTimestamp()}));
});
test('admin catalogue update and audit work together; audit history cannot be overwritten',async()=>{
  const db=admin(),batch=writeBatch(db);
  batch.set(doc(db,'catalogOverrides/test-course'),{hidden:false,featured:true,updatedBy:'admin',updatedAt:serverTimestamp()});
  batch.set(doc(db,'adminAudit/test'),{courseId:'test-course',action:'{"featured":true}',actor:'admin',createdAt:serverTimestamp()});
  await assertSucceeds(batch.commit());await assertSucceeds(getDocs(collection(db,'adminAudit')));
  await assertFails(setDoc(doc(db,'adminAudit/test'),{courseId:'test-course',action:'edited',actor:'admin',createdAt:serverTimestamp()}));
  await assertFails(deleteDoc(doc(db,'adminAudit/test')));
});
test('admin overrides require valid flags and an accurate actor',async()=>{
  const db=admin(),ref=doc(db,'catalogOverrides/test-course');
  await assertFails(setDoc(ref,{hidden:'true',featured:false,updatedBy:'admin',updatedAt:serverTimestamp()}));
  await assertFails(setDoc(ref,{hidden:true,featured:false,updatedBy:'other',updatedAt:serverTimestamp()}));
});
