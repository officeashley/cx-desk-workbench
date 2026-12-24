'use strict';
/* Boot */
{
  const start = (hot) => {
    const saved = lsLoad();
    if (saved && Array.isArray(saved.cases) && saved.cases.length) ST = saved;
    else ST = {v: 1, lang: 'ja', cur: null, cases: [normCase(demoCase())], pb: clone(PB_DEFAULT)};
    /* add the outbound timeshare and Temu demos once (fixed ids, so devices that sync do not duplicate them) */
    if (!ST.demoInd) { [['demo-tsob', demoCaseOb], ['demo-temu', demoCaseTemu]].forEach(([id, f]) => { if (!ST.cases.some(c => c.id === id)) ST.cases.push(normCase(f(id))); }); ST.demoInd = 1; }
    ST.pb = fixPB(ST.pb);
    ST.cases.forEach(normCase);
    LANG = ST.lang || 'ja';
    C = ST.cases.find(c => c.id === ST.cur) || ST.cases[0]; ST.cur = C.id;
    const h = location.hash.slice(1); VIEW = MODS[h] ? h : (hot?.view && MODS[hot.view] ? hot.view : 'home');
    render(); lsSave();
    dbInit();
    try { snapAuto(); } catch (e) {}
    setTimeout(termsGate, 300);
    if (!$('status').textContent) setStatus(L('この端末に保存しています', 'Saved on this device'));
  };
  document.addEventListener('input', e => { if (e.target.matches('input[type=text],textarea')) onField(e); });
  document.addEventListener('change', e => { if (e.target.matches('select,input[type=checkbox],input[type=date]')) onField(e); });
  $('caseSel').addEventListener('change', e => switchCase(e.target.value));
  $('bNew').onclick = newCaseDialog;
  try { sInit(); } catch (e) {}
  $('bBk').onclick = backupDialog;
  $('fileIn').addEventListener('change', e => { const f = e.target.files[0]; if (f) importFile(f); e.target.value = ''; });
  $('bLang').onclick = () => { LANG = LANG === 'ja' ? 'en' : 'ja'; ST.lang = LANG; AIHIST = []; lsSave(); render(); };
  $('bAI').onclick = () => aiOpen($('ai').hidden);
  $('aiX').onclick = () => aiOpen(false);
  $('aiForm').addEventListener('submit', e => { e.preventDefault(); const v = $('aiIn').value.trim(); if (!v) return; $('aiIn').value = ''; aiChat(v); });
  $('aiIn').addEventListener('keydown', e => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); $('aiForm').requestSubmit(); } });
  $('dlg').addEventListener('click', e => { if (e.target.id === 'dlg') closeDlg(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('dlg').hidden) closeDlg(); });
  window.addEventListener('beforeunload', () => { try { saveNow(); } catch (e) {} });
  const hot = window.claude?.hot;
  if (hot?.ready) hot.ready(d => start(d)); else start(hot?.data ?? null);
}
