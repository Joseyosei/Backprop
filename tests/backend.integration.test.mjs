import test from 'node:test';
import assert from 'node:assert/strict';
import {deleteApp} from 'firebase/app';
import {connectAuthEmulator} from 'firebase/auth';
import {connectFirestoreEmulator,terminate} from 'firebase/firestore';
import {AccountStore} from '../assets/backend.js';

// The demo prefix and explicit emulator hosts prevent all production access.
test('actual account service supports verification, saved progress, login and password recovery',async t=>{
  assert.ok(process.env.FIRESTORE_EMULATOR_HOST&&process.env.FIREBASE_AUTH_EMULATOR_HOST,'Run through Firebase emulators:exec');
  globalThis.location={origin:'http://localhost:4173'};
  const store=new AccountStore({apiKey:'demo-api-key',projectId:'demo-backprop',authDomain:'demo-backprop.firebaseapp.com',appId:'demo-app'});
  connectAuthEmulator(store.auth,'http://'+process.env.FIREBASE_AUTH_EMULATOR_HOST,{disableWarnings:true});
  const [host,port]=process.env.FIRESTORE_EMULATOR_HOST.split(':');connectFirestoreEmulator(store.db,host,Number(port));
  t.after(async()=>{await store.logout();await terminate(store.db);await deleteApp(store.auth.app);delete globalThis.location});
  const email='account-flow@example.test',password='a temporary test passphrase';
  await store.signup('Account Test',email,password);assert.equal(store.user.emailVerified,false);
  await assert.rejects(store.progress(),/Verified account required/);
  const outbox=async()=>{const r=await fetch('http://'+process.env.FIREBASE_AUTH_EMULATOR_HOST+'/emulator/v1/projects/demo-backprop/oobCodes');return (await r.json()).oobCodes};
  const verification=(await outbox()).find(x=>x.email===email&&x.requestType==='VERIFY_EMAIL');assert.ok(verification);
  await store.verifyEmail(verification.oobCode);await store.refresh();assert.equal(store.user.emailVerified,true);
  assert.equal((await store.profile()).email,email);assert.equal(await store.isAdmin(),false);
  await store.setStatus('test-course','saved');assert.equal((await store.progress())[0].status,'saved');
  await store.setStatus('test-course','completed');await store.saveProfile('Updated Test','mobile');
  await store.logout();await store.login(email,password);assert.equal((await store.profile()).name,'Updated Test');
  assert.equal((await store.progress())[0].status,'completed');
  await store.removeCourse('test-course');assert.equal((await store.progress()).length,0);
  await store.logout();await store.resetEmail(email);
  const reset=(await outbox()).findLast(x=>x.email===email&&x.requestType==='PASSWORD_RESET');assert.ok(reset);
  assert.equal(await store.verifyReset(reset.oobCode),email);
  await store.confirmReset(reset.oobCode,'a replacement test passphrase');
  await assert.rejects(store.login(email,password));
  await store.login(email,'a replacement test passphrase');assert.equal(store.user.email,email);
  await assert.rejects(store.confirmReset(reset.oobCode,'another test passphrase'));
});
