'use strict';
/* Cloud save and AI access card (GitHub / Vercel build). Shown on the Maintenance & support page. */
function platformCard() {
  const P = window.SUITE_PLATFORM; if (!P) return '';
  const u = P.user(), mode = P.cfg.aiMode;
  const cloud = !P.cloudEnabled ? `<p class="note">${L('クラウド保存は設定されていません。データはこのブラウザだけに保存されます（設定方法：docs/01_環境構築手順書.md）。', 'Cloud save is not configured. Data stays in this browser (see docs/01).')}</p>`
    : P.signedIn() ? `<p>${L('ログイン中：', 'Signed in: ')}<b>${esc(u?.email || '')}</b></p><div class="row" style="gap:8px"><button class="btn sm" id="pfSync">${L('今すぐ同期', 'Sync now')}</button><button class="btn sm ghost" id="pfOut">${L('ログアウト', 'Sign out')}</button></div>`
    : `<div class="fg"><label class="fld"><span>${L('メールアドレス', 'Email')}</span><input type="email" id="pfMail" autocomplete="username"></label><label class="fld"><span>${L('パスワード', 'Password')}</span><input type="password" id="pfPw" autocomplete="current-password"></label></div><button class="btn pri sm" id="pfIn">${L('ログイン', 'Sign in')}</button>`;
  const ai = mode === 'off' ? `<p class="note">${L('AIはサーバーで設定されていません（Vercelの環境変数 AI_GATEWAY_API_KEY・AI_GATEWAY_MODEL と、ログインまたはアクセスコードの設定が必要です）。', 'AI is not configured on the server (set AI_GATEWAY_API_KEY, AI_GATEWAY_MODEL and either sign-in or an access code).')}</p>`
    : mode === 'supabase' ? `<p class="note">${P.signedIn() ? L('ログインしているので、許可されたユーザーならAIを使えます。', 'You are signed in; AI works for allowed users.') : L('AIを使うには、上でログインしてください（許可されたユーザーのみ）。', 'Sign in above to use AI (allowed users only).')}</p>`
    : `<div class="row" style="gap:8px;align-items:flex-end"><label class="fld" style="flex:1"><span>${L('AIのアクセスコード', 'AI access code')}</span><input type="password" id="pfCode" placeholder="${P.hasCode() ? L('設定済み（変えるときだけ入力）', 'Saved (type to change)') : ''}" autocomplete="off"></label><button class="btn sm" id="pfCodeSave">${L('保存', 'Save')}</button>${P.hasCode() ? `<button class="btn sm ghost" id="pfCodeDel">${L('消す', 'Remove')}</button>` : ''}</div><p class="note">${L('コードはこのブラウザにだけ保存し、AIを呼ぶときにサーバーで照合します。', 'Stored in this browser only and checked by the server on each AI call.')}</p>`;
  return `<div class="card"><h3>${L('クラウド保存とAI', 'Cloud save & AI')}</h3>
    <div class="g2"><div><h4>${L('クラウド保存（Supabase）', 'Cloud save (Supabase)')}</h4>${cloud}</div><div><h4>${L('AI（Vercel AI Gateway）', 'AI (Vercel AI Gateway)')}</h4>${ai}</div></div></div>`;
}
function platformReset() { try { SAMPLE = undefined; } catch (e) {} }
function platformBind() {
  const P = window.SUITE_PLATFORM; if (!P) return;
  const on = (id, fn) => { const el = $(id); if (el) el.onclick = fn; };
  on('pfIn', async () => {
    const m = $('pfMail').value.trim(), p = $('pfPw').value; if (!m || !p) return toast(L('メールとパスワードを入れてください', 'Enter email and password'));
    try { await P.signIn(m, p); platformReset(); toast(L('ログインしました', 'Signed in')); await dbInit(); render(); } catch (e) { toast(L('ログインできませんでした', 'Sign-in failed')); }
  });
  on('pfOut', async () => { await P.signOut(); DB = null; UID = null; platformReset(); setStatus(L('この端末に保存しています', 'Saved on this device')); toast(L('ログアウトしました', 'Signed out')); render(); });
  on('pfSync', async () => { await dbInit(); toast(L('同期しました', 'Synced')); render(); });
  on('pfCodeSave', () => { const v = $('pfCode').value.trim(); if (!v) return; P.setCode(v); platformReset(); toast(L('保存しました', 'Saved')); render(); });
  on('pfCodeDel', () => { P.setCode(''); platformReset(); render(); });
}
