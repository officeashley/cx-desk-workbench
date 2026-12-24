import {rm, cp, writeFile} from 'node:fs/promises';
import {aiMode} from '../server/models/AuthService.js';
const base = new URL('../', import.meta.url), out = new URL('dist/', base);
await rm(out, {recursive: true, force: true});
await cp(new URL('src/main/webapp/', base), out, {recursive: true});
const url = (process.env.SUPABASE_URL || '').trim().replace(/\/$/, '');
const key = (process.env.SUPABASE_PUBLISHABLE_KEY || '').trim();
if (Boolean(url) !== Boolean(key)) throw Error('SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY must both be set or both blank.');
if (url && !/^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(url)) throw Error('Use your HTTPS Supabase project URL (project.supabase.co).');
if (key.startsWith('sb_secret_')) throw Error('Secret key cannot be exposed in browser config.');
if (key && !key.startsWith('sb_publishable_')) throw Error('Use a Supabase publishable key (sb_publishable_...), not legacy or service keys.');
const code = process.env.AI_ACCESS_CODE || '';
if (code && code.length < 8) throw Error('AI_ACCESS_CODE must be at least 8 characters.');
const mode = aiMode({...process.env, SUPABASE_URL: url, SUPABASE_PUBLISHABLE_KEY: key});
/* Only public values go to the browser. Server secrets (AI key, access code) never do. */
/* AI budget per minute: free tiers (Groq: 8,000 tokens per minute) refuse larger requests, so the browser shortens what it sends */
const tpm = parseInt(process.env.AI_TPM, 10) || (/groq\.com/i.test(process.env.AI_GATEWAY_BASE_URL || '') ? 8000 : 0);
const maxOut = parseInt(process.env.AI_MAX_TOKENS, 10) || 0;
await writeFile(new URL('js/config.js', out), 'window.SUITE_CONFIG = Object.freeze(' + JSON.stringify({supabaseUrl: url, supabaseKey: key, aiMode: mode, aiTpm: tpm, aiMaxTokens: maxOut}) + ');\n');
console.log('Built dist/ · cloud:', Boolean(url), '· AI:', mode);
