import {initializeApp} from 'firebase/app';
import {getAuth,createUserWithEmailAndPassword,signInWithEmailAndPassword,signOut,sendEmailVerification,sendPasswordResetEmail,updateProfile,verifyPasswordResetCode,confirmPasswordReset,applyActionCode,reload,onIdTokenChanged} from 'firebase/auth';
import {getFirestore,doc,getDoc,getDocs,setDoc,deleteDoc,collection,query,orderBy,limit,startAfter,serverTimestamp,writeBatch,getCountFromServer} from 'firebase/firestore';
import {validCourseId,STATUSES} from './core.js';

export class AccountStore{
  constructor(config){const app=initializeApp(config);this.auth=getAuth(app);this.db=getFirestore(app)}
  get user(){return this.auth.currentUser}
  async ready(){
    await this.auth.authStateReady();
    const user=this.user;
    if(user?.emailVerified){
      const token=await user.getIdTokenResult();
      if(token.claims.email_verified!==true)await user.getIdToken(true);
    }
    return this.user;
  }
  watchSession(callback){return onIdTokenChanged(this.auth,callback)}
  async signup(name,email,password){
    const {user}=await createUserWithEmailAndPassword(this.auth,email,password);
    await updateProfile(user,{displayName:name});
    await this.sendVerification();
    return user;
  }
  login(email,password){return signInWithEmailAndPassword(this.auth,email,password)}
  logout(){return signOut(this.auth)}
  sendVerification(){return sendEmailVerification(this.user,{url:location.origin+'/login?verified=1'})}
  resetEmail(email){return sendPasswordResetEmail(this.auth,email,{url:location.origin+'/login?reset=1'})}
  verifyReset(code){return verifyPasswordResetCode(this.auth,code)}
  confirmReset(code,password){return confirmPasswordReset(this.auth,code,password)}
  verifyEmail(code){return applyActionCode(this.auth,code)}
  async refresh(){await reload(this.user);await this.user.getIdToken(true);return this.user}
  requireUser(){if(!this.user?.emailVerified)throw Object.assign(new Error('Verified account required'),{code:'permission-denied'});return this.user}
  async profile(){
    const user=this.requireUser(),ref=doc(this.db,'userProfiles',user.uid),snap=await getDoc(ref);
    if(snap.exists())return {id:user.uid,...snap.data()};
    const profile={name:user.displayName||'',email:user.email,focus:'',createdAt:serverTimestamp(),updatedAt:serverTimestamp()};
    await setDoc(ref,profile);return {id:user.uid,...profile};
  }
  async saveProfile(name,focus){const user=this.requireUser();await setDoc(doc(this.db,'userProfiles',user.uid),{name,focus,updatedAt:serverTimestamp()},{merge:true});await updateProfile(user,{displayName:name})}
  async isAdmin(){if(!this.user?.emailVerified)return false;const snap=await getDoc(doc(this.db,'adminAccess',this.user.email.toLowerCase()));return snap.exists()&&snap.data().enabled===true}
  async progress(){const user=this.requireUser();return (await getDocs(collection(this.db,'courseProgress',user.uid,'courses'))).docs.map(d=>({id:d.id,...d.data()}))}
  async setStatus(id,status){if(!validCourseId(id)||!STATUSES.includes(status))throw new Error('Invalid course status');const user=this.requireUser();await setDoc(doc(this.db,'courseProgress',user.uid,'courses',id),{status,updatedAt:serverTimestamp()})}
  async removeCourse(id){if(!validCourseId(id))throw new Error('Invalid course');const user=this.requireUser();await deleteDoc(doc(this.db,'courseProgress',user.uid,'courses',id))}
  async importProgress(ids){const user=this.requireUser();for(let i=0;i<ids.length;i+=200){const batch=writeBatch(this.db);for(const id of ids.slice(i,i+200)){if(!validCourseId(id))throw new Error('Invalid course');batch.set(doc(this.db,'courseProgress',user.uid,'courses',id),{status:'completed',updatedAt:serverTimestamp()})}await batch.commit()}}
  async overrides(){return (await getDocs(collection(this.db,'catalogOverrides'))).docs.map(d=>({id:d.id,...d.data()}))}
  async updateOverride(id,changes){
    if(!validCourseId(id)||Object.keys(changes).some(k=>!['hidden','featured'].includes(k)))throw new Error('Invalid catalogue update');
    this.requireUser();const ref=doc(this.db,'catalogOverrides',id),old=await getDoc(ref);
    const batch=writeBatch(this.db);batch.set(ref,{hidden:false,featured:false,...(old.exists()?old.data():{}),...changes,updatedBy:this.user.uid,updatedAt:serverTimestamp()});
    batch.set(doc(collection(this.db,'adminAudit')),{courseId:id,action:JSON.stringify(changes),actor:this.user.uid,createdAt:serverTimestamp()});await batch.commit();
  }
  async members(cursor=null){const constraints=[orderBy('createdAt','desc'),limit(25)];if(cursor)constraints.push(startAfter(cursor));const snap=await getDocs(query(collection(this.db,'userProfiles'),...constraints));return {rows:snap.docs.map(d=>({id:d.id,...d.data()})),cursor:snap.docs.at(-1)||null,hasMore:snap.docs.length===25}}
  async memberCount(){return (await getCountFromServer(collection(this.db,'userProfiles'))).data().count}
}

export async function connect(){
  const response=await fetch('/config.json',{cache:'no-store'});if(!response.ok)throw new Error('Account configuration unavailable');
  const {firebase}=await response.json();
  if(!firebase?.apiKey||!firebase?.projectId||!firebase?.authDomain||!firebase?.appId)return null;
  const store=new AccountStore(firebase);await store.ready();return store;
}
