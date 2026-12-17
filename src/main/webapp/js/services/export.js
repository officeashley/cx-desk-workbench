import {esc} from '../utils/format.js';
export function saveFile(filename,body,type){const url=URL.createObjectURL(new Blob([body],{type}));const a=document.createElement('a');a.href=url;a.download=filename;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),5000);}
export async function downloadProposal(state,article){const styles=await Promise.all(['base','workbench'].map(async name=>{const r=await fetch('./css/'+name+'.css');if(!r.ok)throw Error('CSSを取得できません');return r.text()}));
 const html='<!DOCTYPE html><html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+esc(state.meta.client)+' '+esc(state.meta.desk)+' 改善のご提案</title><style>'+styles.join('\n')+' :root{color-scheme:light}body{background:#fff;color:#10223a;max-width:1000px;margin:0 auto;padding:24px}@media print{body{padding:0}.card{border:none}}</style></head><body>'+article.outerHTML+'</body></html>';
 const name=(state.meta.client||'proposal').replace(/[^\p{L}\p{N} _.-]/gu,'_');
 saveFile(name+'_提案書.html',html,'text/html;charset=utf-8');
}
