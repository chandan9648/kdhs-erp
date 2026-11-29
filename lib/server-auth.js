import {adminAuth,db} from './firebase-admin';
export async function requireUser(req,roles=[]){
 const h=req.headers.get('authorization')||'';if(!h.startsWith('Bearer ')){const e=new Error('Authentication required');e.status=401;throw e}
 let decoded;try{decoded=await adminAuth().verifyIdToken(h.slice(7))}catch{const e=new Error('Invalid or expired session');e.status=401;throw e}
 const snap=await db().collection('users').doc(decoded.uid).get();
 if(!snap.exists){const e=new Error('User profile not found. Contact the school administrator.');e.status=403;throw e}
 const user={uid:decoded.uid,...snap.data(),email:decoded.email||snap.data().email};
 if(user.status==='disabled'){const e=new Error('Your account is disabled');e.status=403;throw e}
 if(roles.length&&!roles.includes(user.role)){const e=new Error('You are not allowed to perform this action');e.status=403;throw e}
 return user;
}
export function jsonError(e){return Response.json({success:false,message:e.message||'Server error'},{status:e.status||500})}
