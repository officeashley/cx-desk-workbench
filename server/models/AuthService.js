export async function verifyUser(token,env=process.env){
 if(!token||!env.SUPABASE_URL||!env.SUPABASE_PUBLISHABLE_KEY)return null;
 const url=env.SUPABASE_URL.trim().replace(/\/$/,'');
 if(!/^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(url))return null;
 const r=await fetch(url+'/auth/v1/user',{headers:{apikey:env.SUPABASE_PUBLISHABLE_KEY,Authorization:'Bearer '+token},signal:AbortSignal.timeout(8000)});
 if(!r.ok)return null;const user=await r.json();return user?.id?user:null;
}
