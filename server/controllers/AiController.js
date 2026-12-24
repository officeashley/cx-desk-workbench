import {aiMode, verifyUser, checkCode} from '../models/AuthService.js';
import {complete} from '../services/aiService.js';
/* POST /api/ai  {input: string | [{role, content}], tier?: 'quick'|'default'|'complex'} → {text, truncated} */
const hits = new Map(); // best-effort limit per warm instance: 30 requests per minute per caller
function limited(key) { const now = Date.now(), a = (hits.get(key) || []).filter(t => now - t < 60000); a.push(now); hits.set(key, a); if (hits.size > 2000) hits.clear(); return a.length > 30; }
export async function handleAi(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  const reply = (status, body) => res.status(status).json(body);
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return reply(405, {error: 'POSTのみ利用できます。'}); }
  const env = process.env, mode = aiMode(env);
  if (mode === 'off') return reply(503, {error: 'AIはサーバーで設定されていません。'});
  let who = '';
  if (mode === 'supabase') {
    const token = (req.headers.authorization || '').match(/^Bearer ([^ ]+)$/i)?.[1];
    if (!token) return reply(401, {error: 'ログインしてください。'});
    try { const user = await verifyUser(token, env); if (!user) return reply(401, {error: '再ログインしてください。'}); const allowed = env.AI_ALLOWED_USER_IDS.split(',').map(x => x.trim()).filter(Boolean); if (!allowed.includes(user.id)) return reply(403, {error: 'AIの利用が許可されていません。'}); who = user.id; }
    catch { return reply(502, {error: '認証サービスに接続できません。'}); }
  } else {
    if (!checkCode(req.headers['x-access-code'], env)) return reply(401, {error: 'アクセスコードが違います。'});
    who = 'code:' + (req.headers['x-forwarded-for'] || '').split(',')[0].trim();
  }
  if (limited(who)) return reply(429, {error: '短時間に送りすぎています。1分ほど待ってください。'});
  let body = req.body; try { if (typeof body === 'string') body = JSON.parse(body); } catch { return reply(400, {error: 'JSONが不正です。'}); }
  if (!body || body.input == null) return reply(400, {error: 'input が必要です。'});
  if (Buffer.byteLength(JSON.stringify(body.input)) > 200000) return reply(413, {error: '入力が大きすぎます（200KBまで）。'});
  try { return reply(200, await complete(body.input, body.tier, env)); }
  catch (e) {
    if (e.message === 'bad_input') return reply(400, {error: 'input の形式が不正です。'});
    if (e.status === 429) {
      if (e.retryAfter) res.setHeader('Retry-After', String(Math.ceil(e.retryAfter)));
      return reply(429, e.daily ? {error: '今日のAIの無料枠（1日あたりの回数・量）を使い切りました。明日以降にもう一度送ってください。', daily: true}
        : {error: 'AIの無料枠の、1分あたりの上限に達しました。少し待ってからもう一度送ってください。', retryAfter: e.retryAfter || null});
    }
    if (e.message === 'too_large') return reply(413, {error: '一度に送る量がAIの上限を超えました。入力を短くするか、1分ほど待ってから送ってください。'});
    return reply(502, {error: 'AIの生成に失敗しました。'});
  }
}
