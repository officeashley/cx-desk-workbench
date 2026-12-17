import {$,esc,man,pct,f1,uid,clone} from '../utils/format.js';
import {AREAS,AN,ROLES,SCN} from '../models/reference.js';
import {sample,blank} from '../models/case.js';
import {validCase,validAI,boundNumber} from '../models/validation.js';
import {readCases,writeCases} from '../models/localCaseDao.js';
import {model} from '../services/diagnosis.js';
import {downloadProposal,saveFile} from '../services/export.js';
import * as cloud from '../services/cloud.js';
import {STEPS,renderView,compose,kpiGap} from '../views/screens.js';

let cases=readCases(),S=cases[0],step=0,dirty=false,timer=null;
if(!S){S=sample();cases=[S];}
function setSt(t){$('saveSt').textContent=t;}
function get(p){return p.split('.').reduce((o,k)=>o?.[k],S);}
function set(p,v){const ks=p.split('.'),last=ks.pop(),o=ks.reduce((o,k)=>o[k],S);o[last]=v;}
function touch(){S.updated=Date.now();S.ai=null;dirty=true;setSt('未保存の変更あり');clearTimeout(timer);timer=setTimeout(save,350);}
function save(){clearTimeout(timer);try{writeCases(cases);dirty=false;setSt('このブラウザに保存済み');return true}catch{dirty=true;setSt('保存失敗：容量・設定を確認');return false}}
function fillCases(){$('caseSel').innerHTML=cases.map(c=>`<option value="${esc(c.id)}"${c.id===S.id?' selected':''}>${esc(c.meta.client||'（無題の案件）')}</option>`).join('');}
function dialog(t,html,ok){$('dlgT').textContent=t;$('dlgB').innerHTML=html;$('dlgOk').hidden=!ok;$('dlg').hidden=false;$('dlgOk').onclick=async()=>{$('dlg').hidden=true;await ok()};}
$('dlgC').onclick=()=>{$('dlg').hidden=true;};
function nav(){$('stepNav').innerHTML=STEPS.map((t,i)=>`<button role="tab" aria-selected="${i===step}" data-step="${i}"><i>${i+1}</i>${t}</button>`).join('');}
function render(){
 nav();fillCases();$('main').innerHTML=renderView(S,step);
 if(step===7){
  $('bAi').onclick=runAI;
  $('bAi').disabled=!cloud.aiEnabled;
  if(!cloud.aiEnabled)$('aiSt').textContent='外部AIは未設定です。提案書の自動作成は利用できます。';
  $('bDl').onclick=async()=>{try{await downloadProposal(S,$('prop'));$('aiSt').textContent='提案書を書き出しました。'}catch{$('aiSt').textContent='書き出しに失敗しました。';}};
  $('bCopy').onclick=async()=>{try{await navigator.clipboard.writeText($('prop').innerText);$('aiSt').textContent='コピーしました'}catch{$('aiSt').textContent='コピーできませんでした'}};
  if($('bAiClr'))$('bAiClr').onclick=()=>{S.ai=null;S.updated=Date.now();save();render()};
 }
}
$('stepNav').onclick=e=>{const b=e.target.closest('[data-step]');if(b){step=+b.dataset.step;render();scrollTo(0,0)}};
$('caseSel').onchange=e=>{if(dirty)save();S=cases.find(c=>c.id===e.target.value)||S;render()};
$('bNew').onclick=()=>{if(dirty)save();S=blank();cases.push(S);step=0;save();render()};
$('bDup').onclick=()=>{let c=clone(S);c.id=uid();c.updated=Date.now();c.meta.client=(c.meta.client||'案件')+'（コピー）';c.ai=null;cases.push(c);S=c;save();render()};
$('bDel').onclick=()=>dialog('この端末の案件を削除しますか？','<p>「'+esc(S.meta.client||'無題')+'」を削除します。クラウドのコピーは削除されません。</p>',()=>{cases=cases.filter(c=>c.id!==S.id);if(!cases.length)cases=[sample()];S=cases[0];step=0;save();render()});
$('bBackup').onclick=()=>saveFile('CX案件バックアップ_'+new Date().toISOString().slice(0,10)+'.json',JSON.stringify({version:1,cases},null,2),'application/json;charset=utf-8');
$('bRestore').onclick=()=>$('backupFile').click();
$('backupFile').onchange=async e=>{
 try{
 const file=e.target.files[0];if(!file)return;if(file.size>10*1024*1024)throw Error('10MBを超えるファイルは読み込めません。');
 const data=JSON.parse(await file.text()),incoming=Array.isArray(data)?data:data?.cases;
 if(!Array.isArray(incoming)||incoming.length===0||incoming.length>1000||!incoming.every(validCase))throw Error('対応する形式ではありません。');
 dialog('バックアップを復元','<p>'+incoming.length+'件を追加します。同じIDの案件はコピーとして追加します。</p>',()=>{for(const item of incoming){const c=clone(item);if(cases.some(x=>x.id===c.id)){c.id=uid();c.meta.client+='（復元）';}cases.push(c)}S=cases.at(-1);step=0;save();render()});
 }catch(e){dialog('復元できません','<p>'+esc(e.message)+'</p>')}finally{$('backupFile').value=''}
};
window.addEventListener('pagehide',()=>{if(dirty)save()});
window.addEventListener('beforeunload',()=>{if(dirty)save()});

async function openCloud(){
 if(!cloud.cloudEnabled){dialog('クラウド保存','<p>Supabaseが未設定です。端末内保存・バックアップ・提案書出力は今すぐ利用できます。</p><p class="note">環境構築手順書の「クラウド設定」を確認してください。</p>');return;}
 if(!cloud.user()){
  dialog('クラウドにログイン','<form class="cloud-form" id="cloudForm"><label>メールアドレス<input id="cloudEmail" type="email" autocomplete="username" required></label><label>パスワード<input id="cloudPassword" type="password" autocomplete="current-password" required></label><button type="submit" class="btn p">ログイン</button><p class="note" id="cloudMsg">管理者が作成したアカウントを使ってください。</p></form>');
  $('cloudForm').onsubmit=async ev=>{ev.preventDefault();const button=ev.target.querySelector('button');button.disabled=true;try{await cloud.signIn($('cloudEmail').value,$('cloudPassword').value);await openCloud()}catch(e){$('cloudMsg').textContent=e.message;button.disabled=false;}};
  return;
 }
 dialog('クラウド案件管理','<p class="note">ログイン中：'+esc(cloud.user().email||'')+'</p><p>端末とクラウドは別の保存領域です。明示的にアップロード・取得します。</p><div class="cloud-actions"><button class="btn p" id="cUpload">現在の案件をアップロード</button><button class="btn" id="cLogout">ログアウト</button></div><p id="cloudMsg" role="status">案件一覧を読み込み中…</p><div class="cloud-form" id="cloudList"></div>');
 $('cLogout').onclick=async()=>{try{await cloud.signOut()}catch{}await openCloud()};
 $('cUpload').onclick=async()=>{if(!confirm('「'+(S.meta.client||'無題')+'」の診断データをクラウドに保存します。既存の同じIDのクラウド案件は上書きされます。続行しますか？'))return;
  try{S.updated=Date.now();save();await cloud.putCloud(clone(S));await openCloud();if($('cloudMsg'))$('cloudMsg').textContent='クラウドに保存しました。'}catch(e){$('cloudMsg').textContent=e.message;}};
 try{
  const rows=await cloud.listCloud();if(!$('cloudList'))return;$('cloudMsg').textContent=rows.length+'件のクラウド案件';
  for(const r of rows){
   const row=document.createElement('div');row.className='row';const label=document.createElement('span');label.textContent=(r.title||'無題')+' · '+new Date(r.updated_at).toLocaleString('ja-JP');row.append(label);
   const getBtn=document.createElement('button');getBtn.className='btn';getBtn.textContent='取得';getBtn.onclick=async()=>{try{const c=await cloud.getCloud(r.case_id);if(cases.some(x=>x.id===c.id)){if(!confirm('端末内にも同じIDがあります。クラウド版はコピーとして追加しますか？'))return;c.id=uid();c.meta.client+='（クラウド取得）'}cases.push(c);S=c;step=0;save();render();$('dlg').hidden=true;}catch(e){$('cloudMsg').textContent=e.message;}};row.append(getBtn);
   const del=document.createElement('button');del.className='btn';del.textContent='クラウド削除';del.onclick=async()=>{if(!confirm('クラウド上の案件だけを削除しますか？'))return;try{await cloud.deleteCloud(r.case_id);await openCloud()}catch(e){$('cloudMsg').textContent=e.message;}};row.append(del);$('cloudList').append(row);
  }
 }catch(e){if($('cloudMsg'))$('cloudMsg').textContent=e.message;}
}
$('bCloud').onclick=openCloud;
async function runAI(){
 const st=$('aiSt');if(!cloud.accessToken()){st.textContent='先にクラウドにログインしてください。';return;}
 if(!confirm('顧客名・KPI・現場ログ・聞き取り・施策を外部AIサービスに送信します。機密情報・個人情報を含まないことと利用許可を確認しましたか？'))return;
 const original=S,version=S.updated,P=compose(S),M=P.M;
 const data={client:S.meta.client,industry:S.meta.industry,desk:S.meta.desk,scope:S.meta.scope,goal:S.meta.goal,scenario:SCN[P.sc].n,
 numbers:{calls:S.kpi.calls,email:S.kpi.email,desk:S.kpi.desk,cons:S.kpi.cons,ans_now:pct(M.b0.ans),ans_after:pct(M.af.ans),fcr_now:S.kpi.fcr+'%',fcr_after:M.fcr2.toFixed(0)+'%',tta_now:S.kpi.tta+'分',tta_after:f1(M.tta2)+'分',freed:f1(M.freedF)+'人分',revenue_month:man(M.rev),npv:man(M.npv),payback:M.pay?M.pay+'ヶ月目':'36ヶ月以内に回収せず',initial:man(M.oneT),maturity:P.all.toFixed(1)},
 issue_ranking:P.A.slice(0,5).map(a=>({area:a.n,score:a.score,maturity:a.avg.toFixed(1)})),
 observations:S.obs.map(o=>({area:AN[o.a],what:o.t,evidence:o.e,priority:o.imp*o.fr})),
 interviews:S.itv.map(o=>({role:o.r,people:o.n,area:AN[o.a],quote:o.q,pain:o.p})),
 initiatives:S.init.filter(i=>i.on).map(i=>({title:i.t,desc:i.d,wave:i.w,area:AN[i.a]})),risks:P.risks};
 st.textContent='AIが文章を作成しています…';$('bAi').disabled=true;
 try{const response=await fetch('/api/proposal',{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+cloud.accessToken()},body:JSON.stringify({data})});const result=await response.json();if(!response.ok)throw Error(result.error||'AI生成に失敗しました。');if(!validAI(result))throw Error('AIの出力形式が不正です。');
  if(S!==original||S.updated!==version){if($('aiSt'))$('aiSt').textContent='編集中のため生成結果を適用しませんでした。再生成してください。';return;}
  S.ai=result;S.updated=Date.now();save();render();if($('aiSt'))$('aiSt').textContent='AI文章を反映しました。内容と数値を必ずご確認ください。';
 }catch(e){if($('aiSt'))$('aiSt').textContent=e.message;}finally{if($('bAi'))$('bAi').disabled=!cloud.aiEnabled;}
}
const LIVE={1:()=>{const el=$('kpiGap');if(el)el.innerHTML=kpiGap(model(S,S.biz.scn))}};
$('main').addEventListener('input',e=>{const t=e.target;
 if(t.dataset.k){const num=t.type==='number';set(t.dataset.k,num?boundNumber(t.dataset.k,t.value):t.value);touch();if(t.dataset.k==='meta.client')fillCases();LIVE[step]?.();return}
 if(t.dataset.l&&t.tagName!=='SELECT'&&t.type!=='checkbox'){const o=S[t.dataset.l][+t.dataset.i];o[t.dataset.f]=t.dataset.n?Math.min(1e6,Math.max(0,+t.value||0)):t.value;touch()}});
$('main').addEventListener('change',e=>{const t=e.target;
 if(t.dataset.l&&(t.tagName==='SELECT'||t.type==='checkbox')){const o=S[t.dataset.l][+t.dataset.i];o[t.dataset.f]=t.type==='checkbox'?t.checked:t.dataset.n?+t.value:t.value;touch();if(step>=2)render()}
 else if(t.dataset.k){if(t.type==='number')t.value=get(t.dataset.k);if(step===6)render()}});
$('main').addEventListener('click',e=>{const t=e.target.closest('button');if(!t)return;
 if(t.dataset.add){const L=t.dataset.add;S[L].push(L==='obs'?{id:uid(),a:'triage',t:'',e:'',imp:2,fr:2}:L==='itv'?{id:uid(),r:ROLES[2],n:1,a:'triage',q:'',p:2}:{id:uid(),c:'X',a:'strategy',t:'',d:'',imp:3,eff:3,w:2,lv:{},custom:true,on:true});touch();render();const f=document.querySelectorAll(`[data-l="${L}"][data-f="${L==='itv'?'q':'t'}"]`);f[f.length-1]?.focus()}
 else if(t.dataset.del){S[t.dataset.del].splice(+t.dataset.i,1);touch();render()}
 else if(t.dataset.mat){S.mat[t.dataset.mat][+t.dataset.j]=+t.dataset.v;touch();render()}
 else if(t.dataset.scn){S.biz.scn=t.dataset.scn;touch();render()}});render();save();
