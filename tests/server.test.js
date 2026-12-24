import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {handleAi} from '../server/controllers/AiController.js';
import {aiMode, checkCode} from '../server/models/AuthService.js';
import {toMessages} from '../server/services/aiService.js';

const KEYS = ['SUPABASE_URL', 'SUPABASE_PUBLISHABLE_KEY', 'AI_GATEWAY_API_KEY', 'AI_GATEWAY_MODEL', 'AI_ALLOWED_USER_IDS', 'AI_ACCESS_CODE', 'AI_GATEWAY_BASE_URL'];
function withEnv(vars, fn) {
  const saved = Object.fromEntries(KEYS.map(k => [k, process.env[k]]));
  KEYS.forEach(k => delete process.env[k]); Object.assign(process.env, vars);
  return Promise.resolve().then(fn).finally(() => KEYS.forEach(k => saved[k] == null ? delete process.env[k] : process.env[k] = saved[k]));
}
function call(req) {
  return new Promise(done => {
    const res = {headers: {}, setHeader(k, v) { this.headers[k] = v; }, status(n) { this.code = n; return this; }, json(o) { done({code: this.code, body: o, headers: this.headers}); }};
    handleAi({method: 'POST', headers: {}, ...req}, res);
  });
}
const AI = {AI_GATEWAY_API_KEY: 'test-key', AI_GATEWAY_MODEL: 'test/model'};

test('mode is off unless the AI key, the model and an access rule are all set', () => {
  assert.equal(aiMode({}), 'off');
  assert.equal(aiMode(AI), 'off');
  assert.equal(aiMode({...AI, AI_ACCESS_CODE: 'short'}), 'off');
  assert.equal(aiMode({...AI, AI_ACCESS_CODE: 'long-enough-code'}), 'code');
  assert.equal(aiMode({...AI, SUPABASE_URL: 'https://x.supabase.co', SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_x', AI_ALLOWED_USER_IDS: 'u1'}), 'supabase');
});
test('access code comparison', () => {
  assert.equal(checkCode('long-enough-code', {AI_ACCESS_CODE: 'long-enough-code'}), true);
  assert.equal(checkCode('wrong-code-here', {AI_ACCESS_CODE: 'long-enough-code'}), false);
  assert.equal(checkCode('', {AI_ACCESS_CODE: 'long-enough-code'}), false);
});
test('message validation', () => {
  assert.deepEqual(toMessages('hi'), [{role: 'user', content: 'hi'}]);
  assert.throws(() => toMessages([{role: 'system', content: 'x'}]));
  assert.throws(() => toMessages([{role: 'user', content: 'a'}, {role: 'assistant', content: 'b'}]));
});
test('controller: method, configuration, access code', () => withEnv({}, async () => {
  assert.equal((await call({method: 'GET'})).code, 405);
  assert.equal((await call({body: {input: 'x'}})).code, 503);
  Object.assign(process.env, AI, {AI_ACCESS_CODE: 'long-enough-code'});
  assert.equal((await call({body: {input: 'x'}})).code, 401);
  assert.equal((await call({headers: {'x-access-code': 'nope-nope-nope'}, body: {input: 'x'}})).code, 401);
  assert.equal((await call({headers: {'x-access-code': 'long-enough-code'}, body: {}})).code, 400);
  assert.equal((await call({headers: {'x-access-code': 'long-enough-code'}, body: {input: 'x'.repeat(210000)}})).code, 413);
}));
test('controller: calls the gateway and returns its text, key only in the header', () => withEnv({...AI, AI_ACCESS_CODE: 'long-enough-code'}, async () => {
  const real = globalThis.fetch; let seen;
  globalThis.fetch = async (url, init) => { seen = {url, init}; return new Response(JSON.stringify({choices: [{message: {content: '答え'}, finish_reason: 'stop'}]}), {status: 200}); };
  try {
    const r = await call({headers: {'x-access-code': 'long-enough-code'}, body: JSON.stringify({input: '質問', tier: 'quick'})});
    assert.equal(r.code, 200); assert.deepEqual(r.body, {text: '答え', truncated: false});
    assert.equal(seen.url, 'https://ai-gateway.vercel.sh/v1/chat/completions');
    assert.equal(seen.init.headers.Authorization, 'Bearer test-key');
    const sent = JSON.parse(seen.init.body); assert.equal(sent.model, 'test/model'); assert.equal(sent.max_tokens, 1500); assert.equal(sent.messages.at(-1).content, '質問');
    assert.ok(!JSON.stringify(r.body).includes('test-key'));
  } finally { globalThis.fetch = real; }
}));
test('controller: supabase mode allows only listed users', () => withEnv({...AI, SUPABASE_URL: 'https://x.supabase.co', SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_x', AI_ALLOWED_USER_IDS: 'u-allowed'}, async () => {
  const real = globalThis.fetch;
  globalThis.fetch = async url => String(url).endsWith('/auth/v1/user') ? new Response(JSON.stringify({id: 'u-other'}), {status: 200}) : new Response('{}', {status: 500});
  try {
    assert.equal((await call({body: {input: 'x'}})).code, 401);
    assert.equal((await call({headers: {authorization: 'Bearer t'}, body: {input: 'x'}})).code, 403);
  } finally { globalThis.fetch = real; }
}));
test('build: browser config carries only public values', () => {
  const env = {...process.env, AI_GATEWAY_API_KEY: 'secret-gateway-key', AI_GATEWAY_MODEL: 'a/b', AI_ACCESS_CODE: 'secret-access-code', SUPABASE_URL: '', SUPABASE_PUBLISHABLE_KEY: ''};
  execFileSync(process.execPath, ['scripts/build.mjs'], {env, stdio: 'pipe'});
  const cfg = readFileSync('dist/js/config.js', 'utf8');
  assert.match(cfg, /"aiMode":"code"/);
  assert.ok(!cfg.includes('secret-gateway-key') && !cfg.includes('secret-access-code'));
  assert.throws(() => execFileSync(process.execPath, ['scripts/build.mjs'], {env: {...env, SUPABASE_URL: 'https://x.supabase.co', SUPABASE_PUBLISHABLE_KEY: 'sb_secret_x'}, stdio: 'pipe'}));
  execFileSync(process.execPath, ['scripts/build.mjs'], {env: {...env, AI_GATEWAY_API_KEY: '', AI_ACCESS_CODE: ''}, stdio: 'pipe'});
});
test('every page the build serves exists and loads the adapter first', () => {
  const index = readFileSync('dist/index.html', 'utf8');
  for (const src of index.matchAll(/<script src="([^"]+)"/g)) readFileSync('dist' + src[1]);
  assert.ok(index.indexOf('/js/services/platform.js') < index.indexOf('/js/controllers/core.js'));
  for (const t of ['workbench', 'navi', 'wfm', 'trainer', 'scripts']) assert.match(readFileSync(`dist/tools/${t}/index.html`, 'utf8'), /<script src="\/js\/services\/platform\.js"><\/script>/);
  const vercel = JSON.parse(readFileSync('vercel.json', 'utf8'));
  assert.ok(vercel.headers[0].headers.some(h => h.key === 'X-Frame-Options' && h.value === 'SAMEORIGIN'));
});
import {maxTokens} from '../server/services/aiService.js';
test('long role-plays keep the scenario and the latest turns', () => {
  const msgs = [{role: 'user', content: 'SCENARIO'}];
  for (let i = 0; i < 60; i++) msgs.push({role: i % 2 ? 'user' : 'assistant', content: 'm' + i});
  const out = toMessages(msgs);
  assert.ok(out.length <= 24); assert.equal(out[0].content, 'SCENARIO'); assert.equal(out.at(-1).content, 'm59');
  for (let i = 1; i < out.length; i++) assert.notEqual(out[i].role, out[i - 1].role);
});
test('AI_MAX_TOKENS caps the answer length', () => {
  assert.equal(maxTokens('complex', {}), 6000);
  assert.equal(maxTokens('complex', {AI_MAX_TOKENS: '2000'}), 2000);
  assert.equal(maxTokens('quick', {AI_MAX_TOKENS: '2000'}), 1500);
});
test('Groq-style settings: base URL, reasoning effort, too-large requests', () => withEnv({...AI, AI_ACCESS_CODE: 'long-enough-code', AI_GATEWAY_BASE_URL: 'https://api.groq.com/openai/v1/', AI_REASONING_EFFORT: 'low', AI_MAX_TOKENS: '2000'}, async () => {
  const real = globalThis.fetch; let seen, status = 200;
  globalThis.fetch = async (url, init) => { seen = {url, init}; return status === 200 ? new Response(JSON.stringify({choices: [{message: {content: 'ok'}, finish_reason: 'stop'}]}), {status}) : new Response('{}', {status}); };
  try {
    const h = {'x-access-code': 'long-enough-code'};
    assert.equal((await call({headers: h, body: {input: 'x', tier: 'complex'}})).code, 200);
    assert.equal(seen.url, 'https://api.groq.com/openai/v1/chat/completions');
    const sent = JSON.parse(seen.init.body); assert.equal(sent.max_tokens, 2000); assert.equal(sent.reasoning_effort, 'low');
    status = 413; assert.equal((await call({headers: h, body: {input: 'x'}})).code, 413);
    status = 429; assert.equal((await call({headers: h, body: {input: 'x'}})).code, 429);
  } finally { globalThis.fetch = real; }
}));
test('Groq free-tier answers: wait time, daily limit, and one request over the per-minute budget', () => withEnv({...AI, AI_ACCESS_CODE: 'long-enough-code', AI_GATEWAY_BASE_URL: 'https://api.groq.com/openai/v1'}, async () => {
  const real = globalThis.fetch; let next;
  globalThis.fetch = async () => next();
  try {
    const h = {'x-access-code': 'long-enough-code'};
    next = () => new Response('{"error":{"message":"Rate limit reached on tokens per minute (TPM): Limit 8000, Used 6000, Requested 4000. Please try again in 14.2s."}}', {status: 429, headers: {'retry-after': '15'}});
    let r = await call({headers: h, body: {input: 'x'}}); assert.equal(r.code, 429); assert.equal(r.body.retryAfter, 15); assert.ok(!r.body.daily);
    next = () => new Response('{"error":{"message":"Rate limit reached on requests per day (RPD): Limit 100, Used 100"}}', {status: 429});
    r = await call({headers: h, body: {input: 'x'}}); assert.equal(r.code, 429); assert.equal(r.body.daily, true); assert.match(r.body.error, /今日/);
    next = () => new Response('{"error":{"message":"Request too large for model `openai/gpt-oss-120b` on tokens per minute (TPM): Limit 8000, Requested 9100, please reduce your message size and try again."}}', {status: 429});
    r = await call({headers: h, body: {input: 'x'}}); assert.equal(r.code, 413);
  } finally { globalThis.fetch = real; }
}));
