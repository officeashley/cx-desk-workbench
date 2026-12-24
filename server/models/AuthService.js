import {createHash, timingSafeEqual} from 'node:crypto';
/* Who may call the AI. Two modes, chosen by environment variables:
   - supabase: a signed-in Supabase user whose id is listed in AI_ALLOWED_USER_IDS
   - code:     a shared access code (AI_ACCESS_CODE) sent in the X-Access-Code header */
export function aiMode(env = process.env) {
  if (!env.AI_GATEWAY_API_KEY || !env.AI_GATEWAY_MODEL) return 'off';
  if (env.SUPABASE_URL && env.SUPABASE_PUBLISHABLE_KEY && (env.AI_ALLOWED_USER_IDS || '').trim()) return 'supabase';
  if ((env.AI_ACCESS_CODE || '').length >= 8) return 'code';
  return 'off';
}
export async function verifyUser(token, env = process.env) {
  if (!token || !env.SUPABASE_URL || !env.SUPABASE_PUBLISHABLE_KEY) return null;
  const url = env.SUPABASE_URL.trim().replace(/\/$/, '');
  if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(url)) return null;
  const r = await fetch(url + '/auth/v1/user', {headers: {apikey: env.SUPABASE_PUBLISHABLE_KEY, Authorization: 'Bearer ' + token}, signal: AbortSignal.timeout(8000)});
  if (!r.ok) return null; const user = await r.json(); return user?.id ? user : null;
}
const digest = s => createHash('sha256').update(String(s)).digest();
export function checkCode(given, env = process.env) {
  const want = env.AI_ACCESS_CODE || ''; if (want.length < 8 || !given) return false;
  return timingSafeEqual(digest(given), digest(want));
}
