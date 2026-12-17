import {verifyUser} from '../models/AuthService.js';
import {generateProposal} from '../services/proposalService.js';
export async function handleProposal(req,res){
 res.setHeader('Cache-Control','no-store');
 const reply=(status,body)=>res.status(status).json(body);
 if(req.method!=='POST'){res.setHeader('Allow','POST');return reply(405,{error:'POSTのみ利用できます。'});}
 const env=process.env,allowed=(env.AI_ALLOWED_USER_IDS||'').split(',').map(x=>x.trim()).filter(Boolean);
 if(!allowed.length||!env.AI_GATEWAY_API_KEY||!env.AI_GATEWAY_MODEL||!env.SUPABASE_URL||!env.SUPABASE_PUBLISHABLE_KEY)return reply(503,{error:'外部AIは設定されていません。'});
 const token=(req.headers.authorization||'').match(/^Bearer ([^ ]+)$/i)?.[1];
 if(!token)return reply(401,{error:'ログインしてください。'});
 try{const user=await verifyUser(token,env);if(!user)return reply(401,{error:'再ログインしてください。'});if(!allowed.includes(user.id))return reply(403,{error:'AI利用が許可されていません。'});}
 catch{return reply(502,{error:'認証サービスに接続できません。'});}
 let body=req.body;try{if(typeof body==='string')body=JSON.parse(body)}catch{return reply(400,{error:'JSONが不正です。'});}
 if(!body?.data||typeof body.data!=='object'||Array.isArray(body.data))return reply(400,{error:'診断データが必要です。'});
 if(Buffer.byteLength(JSON.stringify(body.data))>60000)return reply(413,{error:'入力データが大きすぎます。60KB以内にしてください。'});
 try{return reply(200,await generateProposal(body.data,env))}catch{return reply(502,{error:'AIの生成に失敗しました。自動作成の提案書をご利用ください。'});}
}
