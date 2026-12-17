import {config} from '../config.js';
import {validCase} from '../models/validation.js';
let session=null;
export const cloudEnabled=Boolean(config.supabaseUrl&&config.supabaseKey);
export const aiEnabled=config.aiEnabled;
export const user=()=>session?.user;
export const accessToken=()=>session?.access_token;
function headers(auth=false){const h={apikey:config.supabaseKey,'Content-Type':'application/json'};if(auth){if(!session)throw Error('ログインが必要です。');h.Authorization='Bearer '+session.access_token;}return h;}
async function request(path,opts={},auth=false){
 if(!cloudEnabled)throw Error('クラウドが未設定です。');
 const res=await fetch(config.supabaseUrl.replace(/\/$/,'')+path,{...opts,headers:{...headers(auth),...opts.headers},cache:'no-store'});
 if(!res.ok){if(res.status===401)session=null;throw Error('通信に失敗しました（'+res.status+'）。必要に応じて再ログインしてください。');}
 const text=await res.text();return text?JSON.parse(text):null;
}
export async function signIn(email,password){session=await request('/auth/v1/token?grant_type=password',{method:'POST',body:JSON.stringify({email,password})});return session.user;}
export async function signOut(){try{if(session)await request('/auth/v1/logout',{method:'POST'},true)}finally{session=null}}
export async function listCloud(){return await request('/rest/v1/cx_cases?select=case_id,title,updated_at&order=updated_at.desc',{method:'GET'},true)}
export async function getCloud(id){const rows=await request('/rest/v1/cx_cases?case_id=eq.'+encodeURIComponent(id)+'&select=payload',{method:'GET'},true);const entry=rows?.[0]?.payload;if(!validCase(entry))throw Error('データが見つからないか形式が不正です。');return entry;}
export async function putCloud(c){if(!validCase(c))throw Error('保存データの形式が不正です。');await request('/rest/v1/cx_cases?on_conflict=owner_id,case_id',{method:'POST',headers:{Prefer:'resolution=merge-duplicates,return=minimal'},body:JSON.stringify({owner_id:user().id,case_id:c.id,title:c.meta.client||'無題',payload:c,updated_at:new Date(c.updated).toISOString()})},true)}
export async function deleteCloud(id){await request('/rest/v1/cx_cases?case_id=eq.'+encodeURIComponent(id),{method:'DELETE',headers:{Prefer:'return=minimal'}},true)}
