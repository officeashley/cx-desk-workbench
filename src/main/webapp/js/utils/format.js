/* ================= utilities ================= */
const $=id=>document.getElementById(id);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const man=v=>{v=+v||0;const a=Math.abs(v);return (v<0?'▲':'')+(a>=1e8?(a/1e8).toFixed(2)+'億':Math.round(a/1e4).toLocaleString()+'万')+'円'};
const pct=v=>(v*100).toFixed(1)+'%';
const f1=v=>(+v).toFixed(1);
const uid=()=>globalThis.crypto?.randomUUID?.() || (Date.now().toString(36)+Math.random().toString(36).slice(2));
const clone=o=>JSON.parse(JSON.stringify(o));
const today=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
export {$,esc,man,pct,f1,uid,clone,today};
