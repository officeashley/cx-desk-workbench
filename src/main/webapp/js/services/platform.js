'use strict';
/* Platform adapter for the GitHub / Vercel build.
   The suite and its tools were written against the claude.ai runtime (window.claude.use(name)).
   Off claude.ai, this file provides the same calls with plain web parts:
     sample    → POST /api/ai (Vercel Function → Vercel AI Gateway; the key stays on the server)
     downloads → a normal browser download
     db / user → Supabase (only after you sign in; otherwise everything stays in this browser)
     embed     → same-site iframes under /tools/ that talk with postMessage
   If the real claude.ai runtime is present, nothing here runs. */
(function () {
  if (window.claude && typeof window.claude.use === 'function') return;
  const CFG = Object.assign({supabaseUrl: '', supabaseKey: '', aiMode: 'off'}, window.SUITE_CONFIG || {});
  const isTool = /^\/tools\//.test(location.pathname);
  const SKEY = 'cxs.session', CKEY = 'cxs.aicode';
  const lsGet = k => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } };
  const lsSet = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  const err = (code, message) => Object.assign(new Error(message || code), {code});

  /* ---------- Supabase session (email + password) ---------- */
  const cloudEnabled = Boolean(CFG.supabaseUrl && CFG.supabaseKey);
  const base = (CFG.supabaseUrl || '').replace(/\/$/, '');
  let session = lsGet(SKEY);
  async function sb(path, opts = {}, auth = false) {
    if (!cloudEnabled) throw err('unavailable', 'クラウドが設定されていません。');
    const headers = {apikey: CFG.supabaseKey, 'Content-Type': 'application/json', ...(opts.headers || {})};
    if (auth) { const t = await token(); if (!t) throw err('not_signed_in', 'ログインしてください。'); headers.Authorization = 'Bearer ' + t; }
    const r = await fetch(base + path, {...opts, headers, cache: 'no-store'});
    if (r.status === 401 && auth) { session = null; lsSet(SKEY, null); }
    if (!r.ok) throw err('http_' + r.status, '通信に失敗しました（' + r.status + '）');
    const text = await r.text(); return text ? JSON.parse(text) : null;
  }
  function keep(s) {
    if (!s || !s.access_token) return null;
    session = {access_token: s.access_token, refresh_token: s.refresh_token, expires_at: Date.now() + (Number(s.expires_in) || 3600) * 1000, user: {id: s.user?.id, email: s.user?.email}};
    lsSet(SKEY, session); return session;
  }
  async function token() {
    if (!session) return null;
    if (session.expires_at - Date.now() > 60000) return session.access_token;
    try { keep(await sb('/auth/v1/token?grant_type=refresh_token', {method: 'POST', body: JSON.stringify({refresh_token: session.refresh_token})})); }
    catch (e) { session = null; lsSet(SKEY, null); }
    return session?.access_token || null;
  }
  async function signIn(email, password) { keep(await sb('/auth/v1/token?grant_type=password', {method: 'POST', body: JSON.stringify({email, password})})); return session?.user || null; }
  async function signOut() { try { if (session) await sb('/auth/v1/logout', {method: 'POST'}, true); } catch (e) {} session = null; lsSet(SKEY, null); }
  const signedIn = () => Boolean(cloudEnabled && session && session.access_token);

  /* ---------- db: documents in public.suite_docs (owner-only by RLS) ---------- */
  const enc = encodeURIComponent;
  const dbNs = {
    doc(path) {
      return {
        async get() { const rows = await sb('/rest/v1/suite_docs?path=eq.' + enc(path) + '&select=body', {method: 'GET'}, true); const b = rows && rows[0] ? rows[0].body : null; return {exists: Boolean(b), data: () => b}; },
        async set(body) { await sb('/rest/v1/suite_docs?on_conflict=owner_id,path', {method: 'POST', headers: {Prefer: 'resolution=merge-duplicates,return=minimal'}, body: JSON.stringify({path, body, updated_at: new Date().toISOString()})}, true); },
        async delete() { await sb('/rest/v1/suite_docs?path=eq.' + enc(path), {method: 'DELETE', headers: {Prefer: 'return=minimal'}}, true); }
      };
    },
    collection(path) {
      const pre = path.replace(/\/$/, '') + '/';
      return {async get() { const rows = await sb('/rest/v1/suite_docs?path=like.' + enc(pre + '%') + '&select=path,body', {method: 'GET'}, true) || []; return {docs: rows.filter(r => !r.path.slice(pre.length).includes('/')).map(r => ({id: r.path.slice(pre.length), data: () => r.body}))}; }};
    }
  };
  const userNs = {id: async () => session?.user?.id || null, me: async () => ({id: session?.user?.id || null, name: session?.user?.email || ''}), isOwner: async () => true, canEdit: async () => true};

  /* ---------- AI through /api/ai ---------- */
  const aiCode = () => { try { return localStorage.getItem(CKEY) || ''; } catch (e) { return ''; } };
  async function callAI(input, opts = {}) {
    const headers = {'Content-Type': 'application/json'};
    if (CFG.aiMode === 'supabase') { const t = await token(); if (!t) throw err('not_granted', 'ログインが必要です。'); headers.Authorization = 'Bearer ' + t; }
    if (CFG.aiMode === 'code') { const c = aiCode(); if (!c) throw err('not_granted', 'アクセスコードが必要です。'); headers['X-Access-Code'] = c; }
    let r;
    try { r = await fetch('/api/ai', {method: 'POST', headers, body: JSON.stringify({input, tier: opts.modelTier || 'default'}), signal: opts.signal}); }
    catch (e) { if (e && e.name === 'AbortError') throw err('aborted', 'aborted'); throw err('network', '通信に失敗しました。'); }
    const j = await r.json().catch(() => ({}));
    if (r.status === 401 || r.status === 403) throw err('not_granted', j.error);
    if (r.status === 429) throw Object.assign(err('rate_limited', j.error), {retryAfter: j.retryAfter || parseFloat(r.headers.get('retry-after')) || null, daily: Boolean(j.daily)});
    if (r.status === 413) throw err('too_large', j.error);
    if (!r.ok) throw err(r.status === 503 ? 'unavailable' : 'failed', j.error || 'AI error');
    return {text: String(j.text || ''), truncated: Boolean(j.truncated)};
  }
  const sample = Object.assign(async (input, opts = {}) => { const r = await callAI(input, opts); try { opts.onText && opts.onText({text: r.text, delta: r.text}); } catch (e) {} return r; }, {
    json: async (input, opts = {}) => {
      const r = await callAI(input, opts); const t = r.text.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
      try { return JSON.parse(t); } catch (e) {}
      const a = t.search(/[[{]/), b = Math.max(t.lastIndexOf('}'), t.lastIndexOf(']'));
      if (a >= 0 && b > a) { try { return JSON.parse(t.slice(a, b + 1)); } catch (e) {} }
      throw err('invalid_output', 'AIの返答を読み取れませんでした。もう一度試してください。');
    },
    limits: async () => ({images: false})
  });
  const aiReady = () => CFG.aiMode === 'supabase' ? signedIn() : CFG.aiMode === 'code' ? Boolean(aiCode()) : false;

  /* ---------- downloads ---------- */
  const downloads = {async save({filename, data}) {
    const blob = data instanceof Blob ? data : new Blob([data instanceof Uint8Array ? data : String(data)], {type: 'application/octet-stream'});
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = filename || 'download'; document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000); return {ok: true};
  }};

  /* ---------- embed: host side (the suite) ---------- */
  const TOOL_PATH = {
    'd853c73b-6276-4f18-ae95-fd4835f65062': '/tools/workbench/index.html',
    '5615074c-64c4-4f17-b356-295b8878ae4b': '/tools/navi/index.html',
    '3d4b21be-7821-4b36-af33-b1aeb02c7837': '/tools/wfm/index.html',
    '94311af2-262c-4040-858d-d5b96dfd4166': '/tools/trainer/index.html',
    '45547536-9ba6-462e-b705-88fe981cf932': '/tools/scripts/index.html'
  };
  const hostNs = {
    async render(el, opts) {
      const slug = opts?.input?.slug, path = TOOL_PATH[slug]; if (!path || !el) throw err('unknown_tool');
      let input = opts.input.input, ready = false; const msgH = [], statH = [];
      const f = document.createElement('iframe'); f.src = path; f.className = 'toolFrame'; f.title = el.getAttribute('title') || 'tool'; f.setAttribute('loading', 'lazy');
      el.innerHTML = ''; el.appendChild(f);
      const send = () => { try { f.contentWindow && f.contentWindow.postMessage({type: 'cx-input', input}, location.origin); } catch (e) {} };
      const onMsg = e => {
        if (!f.isConnected) { window.removeEventListener('message', onMsg); return; }
        if (e.source !== f.contentWindow || e.origin !== location.origin || !e.data || typeof e.data !== 'object') return;
        if (e.data.type === 'cx-ready') { ready = true; send(); }
        if (e.data.type === 'cx-emit') msgH.forEach(h => { try { h(e.data.msg); } catch (x) {} });
      };
      window.addEventListener('message', onMsg);
      f.addEventListener('load', () => { send(); statH.forEach(h => h({status: 'ready'})); });
      return {onMessage: h => msgH.push(h), onStatus: h => statH.push(h), update: o => { input = o?.input?.input ?? input; if (ready || f.contentWindow) send(); }};
    }
  };
  /* ---------- embed: tool side (pages under /tools/) ---------- */
  let toolNs = null;
  if (isTool && window.parent !== window) {
    let last = null; const inH = [];
    window.addEventListener('message', e => {
      if (e.source !== window.parent || e.origin !== location.origin || !e.data || e.data.type !== 'cx-input') return;
      last = e.data.input; inH.forEach(h => { try { h(last); } catch (x) {} });
    });
    toolNs = {input: () => last, onInput: h => inH.push(h), emit: msg => { try { window.parent.postMessage({type: 'cx-emit', msg}, location.origin); } catch (e) {} }, fit: () => {}};
    const hello = () => { try { window.parent.postMessage({type: 'cx-ready'}, location.origin); } catch (e) {} };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', hello); else hello();
  }

  window.claude = {use: async name => {
    switch (name) {
      case 'sample': return CFG.aiMode === 'off' ? null : sample;
      case 'downloads': return downloads;
      case 'db': return !isTool && signedIn() ? dbNs : null;
      case 'user': return !isTool && signedIn() ? userNs : null;
      case 'embed': return isTool ? toolNs : hostNs;
      default: return null;
    }
  }};
  /* for the account card on the Maintenance page */
  window.SUITE_PLATFORM = {
    cfg: CFG, cloudEnabled, signedIn, user: () => session?.user || null, signIn, signOut, aiReady,
    hasCode: () => Boolean(aiCode()), setCode: c => { try { c ? localStorage.setItem(CKEY, c) : localStorage.removeItem(CKEY); } catch (e) {} }
  };
})();
