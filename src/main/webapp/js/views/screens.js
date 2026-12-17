import {esc,man,pct,f1} from '../utils/format.js';
import {AREAS,AN,LV,ROLES,SCN} from '../models/reference.js';
import {model,areaScores} from '../services/diagnosis.js';
import {hbar,matrix,lineCum,waterfall,tornado,gantt} from './charts.js';
let S;
const STEPS=['案件情報','KPI入力','現場検証','聞き取り','成熟度評価','課題と施策','ビジネスケース','提案書'];
const fld=(path,label,type='text',ext='')=>{const v=get(path);return`<div class="fl"><label for="f_${path}">${label}</label>${type==='area'?`<textarea id="f_${path}" data-k="${path}">${esc(v)}</textarea>`:`<input id="f_${path}" data-k="${path}" type="${type}" ${type==='number'?'inputmode="decimal" step="any"':''} value="${esc(v)}" ${ext}>`}</div>`};
function get(p){return p.split('.').reduce((o,k)=>o?.[k],S)}
const sel=(attrs,opts,v)=>`<select ${attrs}>${opts.map(o=>{const[val,l]=Array.isArray(o)?o:[o,o];return`<option value="${esc(val)}"${String(val)===String(v)?' selected':''}>${esc(l)}</option>`}).join('')}</select>`;
const areaOpts=AREAS.map(a=>[a.k,a.n]);

function vMeta(){const m=S.meta;return`<h2>案件情報</h2><p class="lead">提案書の表紙と前提になる情報です。サンプル案件が入っています。新しい案件は上の「新規案件」から始めてください。</p>
<div class="card"><div class="g2">${fld('meta.client','クライアント名')}${fld('meta.industry','業種')}${fld('meta.desk','対象の窓口・センター名')}${fld('meta.consultant','提案者')}${fld('meta.date','提案日','date')}</div>
${fld('meta.scope','対象業務・チャネル','area')}${fld('meta.goal','クライアントが目指す姿（ヒアリングで聞いた言葉）','area')}</div>
<div class="card"><h3>このワークベンチの使い方</h3><ol style="margin:0;padding-left:1.3em"><li>2〜5で、現地で取った数字・観察・聞き取り・成熟度評価を入力します。</li><li>6で、課題の優先順位を確認し、実施する施策を選びます。</li><li>7で、シナリオ別の効果・投資回収・感度を確認します。</li><li>8で、提案書を確認し、AIで文章を仕上げてファイルに書き出します。</li></ol><p class="note">入力内容は自動で保存されます（このページの持ち主だけが見られます）。</p></div>`}

function vKpi(){const k='kpi.';const M=model(S,S.biz.scn);return`<h2>KPI入力</h2><p class="lead">システムのログ、月次レポート、現地での計測から取った現状値を入れてください。右側に目標値との差がすぐ出ます。</p>
<div class="g2"><div class="card"><h3>受付量と処理時間</h3><div class="g2">${fld(k+'calls','電話・チャット受付（件/月）','number')}${fld(k+'aht','電話・チャットの平均処理時間 AHT（秒）','number')}${fld(k+'email','メール・ポータル受付（件/月）','number')}${fld(k+'emin','メール1件の処理時間（分）','number')}${fld(k+'hours','月間受付時間（時間）','number')}${fld(k+'peak','ピーク係数（最繁時/平均）','number')}</div>
<h3>体制</h3><div class="g2">${fld(k+'desk','受付担当の人員（FTE）','number')}${fld(k+'cons','専門スタッフが窓口対応に使う工数（FTE）','number')}${fld(k+'shr','シュリンケージ（休憩・研修等の割合 %）','number')}</div>
<h3>品質</h3><div class="g2">${fld(k+'fcr','一次解決率 FCR（%）','number')}${fld(k+'tta','インシデント初動時間（分）','number')}${fld(k+'csat','顧客満足度（5点満点）','number')}</div></div>
<div><div class="card"><h3>目標値</h3><div class="g2">${fld(k+'tAns','目標応答率（0〜1）','number')}${fld(k+'tSl','目標サービスレベル 20秒以内（0〜1）','number')}${fld(k+'tFcr','目標FCR（0〜1）','number')}${fld(k+'tTta','目標初動時間（分）','number')}${fld(k+'tCsat','目標顧客満足度','number')}</div></div>
<div class="card"><h3>現状と目標の差</h3><div id="kpiGap">${kpiGap(M)}</div><p class="note">応答率・サービスレベルは、入力値から待ち行列モデルで推計したピーク時の値です。実測値がある場合は現場検証に記録してください。</p></div></div></div>`}
function kpiGap(M){const k=M.k;return hbar([{l:'ピーク時応答率',v:M.b0.ans*100,tg:k.tAns*100,s:Math.round(M.b0.ans*100)+'%',o:M.b0.ans<k.tAns},{l:'サービスレベル',v:M.b0.sl*100,tg:k.tSl*100,s:Math.round(M.b0.sl*100)+'%',o:M.b0.sl<k.tSl},{l:'一次解決率',v:k.fcr,tg:k.tFcr*100,s:k.fcr+'%',o:k.fcr<k.tFcr*100},{l:'顧客満足度',v:k.csat*20,tg:k.tCsat*20,s:k.csat,o:k.csat<k.tCsat},{l:'初動の速さ',v:Math.max(0,100-k.tta),tg:100-k.tTta,s:k.tta+'分',o:k.tta>k.tTta}],100)+`<p class="note">黒線が目標。橙は目標未達。専門スタッフの窓口工数は全体の ${pct(k.cons/Math.max(.000001,k.desk+k.cons))} です。</p>`}

function vObs(){return`<h2>現場検証ログ</h2><p class="lead">現地で見たこと・測ったことを1行ずつ記録します。根拠（何を何件見たか）を書いておくと、提案書の「主要な発見」にそのまま使われます。影響×頻度で優先度が決まります。</p>
<div class="card scroll"><table><thead><tr><th>#</th><th style="min-width:150px">領域</th><th style="min-width:260px">観察事項</th><th style="min-width:220px">根拠・データ</th><th>影響</th><th>頻度</th><th>優先度</th><th></th></tr></thead><tbody>${S.obs.map((o,i)=>`<tr><td>${i+1}</td><td>${sel(`data-l="obs" data-i="${i}" data-f="a"`,areaOpts,o.a)}</td><td><textarea data-l="obs" data-i="${i}" data-f="t">${esc(o.t)}</textarea></td><td><textarea data-l="obs" data-i="${i}" data-f="e">${esc(o.e)}</textarea></td><td>${sel(`data-l="obs" data-i="${i}" data-f="imp" data-n="1"`,[[1,'小'],[2,'中'],[3,'大']],o.imp)}</td><td>${sel(`data-l="obs" data-i="${i}" data-f="fr" data-n="1"`,[[1,'まれ'],[2,'時々'],[3,'常時']],o.fr)}</td><td>${prio(o.imp*o.fr)}</td><td><button class="x" data-del="obs" data-i="${i}" aria-label="削除">×</button></td></tr>`).join('')}</tbody></table>
<div class="row" style="margin-top:10px"><button class="btn p" data-add="obs">＋ 観察を追加</button><span class="note">${S.obs.length}件</span></div></div>`}
const prio=v=>v>=6?'<span class="pill h">高</span>':v>=3?'<span class="pill m">中</span>':'<span class="pill l">低</span>';

function vItv(){const by={};S.itv.forEach(o=>{by[o.a]=(by[o.a]||0)+o.p*(+o.n||1)});const mx=Math.max(1,...Object.values(by));
 return`<h2>聞き取りログ</h2><p class="lead">誰が何と言ったかを、発言に近い言葉で記録します。同じ意見を言った人数と困り度合いで重みづけし、領域ごとのテーマとして集計します。発言は提案書で匿名の引用として使います。</p>
<div class="card scroll"><table><thead><tr><th>#</th><th style="min-width:150px">立場</th><th>人数</th><th style="min-width:150px">領域</th><th style="min-width:320px">発言の要旨</th><th>困り度</th><th></th></tr></thead><tbody>${S.itv.map((o,i)=>`<tr><td>${i+1}</td><td>${sel(`data-l="itv" data-i="${i}" data-f="r"`,ROLES,o.r)}</td><td style="width:80px"><input type="number" inputmode="numeric" data-l="itv" data-i="${i}" data-f="n" data-n="1" value="${esc(o.n)}"></td><td>${sel(`data-l="itv" data-i="${i}" data-f="a"`,areaOpts,o.a)}</td><td><textarea data-l="itv" data-i="${i}" data-f="q">${esc(o.q)}</textarea></td><td>${sel(`data-l="itv" data-i="${i}" data-f="p" data-n="1"`,[[1,'低'],[2,'中'],[3,'高']],o.p)}</td><td><button class="x" data-del="itv" data-i="${i}" aria-label="削除">×</button></td></tr>`).join('')}</tbody></table>
<div class="row" style="margin-top:10px"><button class="btn p" data-add="itv">＋ 発言を追加</button><span class="note">${S.itv.length}件・延べ${S.itv.reduce((x,o)=>x+(+o.n||0),0)}人</span></div></div>
<div class="card"><h3>領域別の声の強さ</h3>${hbar(AREAS.map(a=>({l:a.n,v:by[a.k]||0,s:by[a.k]||0,o:(by[a.k]||0)>=mx*.6})).filter(r=>r.v>0).sort((a,b)=>b.v-a.v),mx)}<p class="note">人数×困り度の合計</p></div>`}

function vMat(){const sc=areaScores(S).sort((a,b)=>AREAS.findIndex(x=>x.k===a.k)-AREAS.findIndex(x=>x.k===b.k));const all=sc.reduce((x,a)=>x+a.avg,0)/sc.length;
 return`<h2>成熟度評価</h2><p class="lead">8領域・24項目を5段階で評価します。1＝${LV[1]}、3＝${LV[3]}、5＝${LV[5]}。観察と聞き取りの結果をもとに、根拠を説明できる点数をつけてください。</p>
<div class="g2"><div class="card scroll"><table class="mat"><tbody>${AREAS.map(a=>`<tr><td colspan="2" style="padding-top:14px"><b>${esc(a.n)}</b></td></tr>`+a.c.map((c,j)=>`<tr><td>${esc(c)}</td><td><div class="sc" role="group" aria-label="${esc(a.n+' '+c)}">${[1,2,3,4,5].map(v=>`<button data-mat="${a.k}" data-j="${j}" data-v="${v}" aria-pressed="${S.mat[a.k][j]===v}" title="${LV[v]}">${v}</button>`).join('')}</div></td></tr>`).join('')).join('')}</tbody></table></div>
<div><div class="card"><h3>総合 <span class="num" style="font-size:32px;color:var(--or)">${all.toFixed(1)}</span> / 5.0</h3>${hbar(sc.map(a=>({l:a.n,v:a.avg,tg:3.5,s:a.avg.toFixed(1),o:a.avg<2.5})),5)}<p class="note">黒線は目標水準3.5。橙は2.5未満。</p></div>
<div class="card"><h3>評価の目安</h3>${[1,2,3,4,5].map(v=>`<div class="row" style="margin:4px 0"><span class="pill">${v}</span>${LV[v]}</div>`).join('')}</div></div></div>`}

function vIssues(){const sc=areaScores(S),M=model(S,S.biz.scn);const ini=S.init;
 return`<h2>課題と施策</h2><p class="lead">成熟度の低さ、現場検証の優先度、聞き取りの声の強さを合わせて、領域ごとの課題スコア（0〜100）を出しています。上位の領域に効く施策から選んでください。効果と難しさは案件に合わせて変えられます。</p>
<div class="g2"><div class="card"><h3>課題の優先順位</h3>${hbar(sc.map(a=>({l:a.n,v:a.score,s:a.score,o:a.score>=50})),100)}<p class="note">内訳：成熟度ギャップ45点＋現場検証35点＋聞き取り20点が上限</p>
<h3 style="margin-top:18px">上位3領域の根拠</h3>${sc.slice(0,3).map(a=>`<div style="margin-bottom:12px"><b>${esc(a.n)}</b> <span class="note">成熟度${a.avg.toFixed(1)}・観察${a.ob.length}件・発言${a.iv.length}件</span><ul style="margin:4px 0;padding-left:1.2em;font-size:14px">${a.ob.slice(0,2).map(o=>`<li>${esc(o.t)}</li>`).join('')}${a.iv.slice(0,1).map(o=>`<li>「${esc(o.q)}」（${esc(o.r)}）</li>`).join('')}</ul></div>`).join('')}</div>
<div class="card"><h3>効果×難しさマトリクス</h3>${matrix(ini)}<p class="note">番号は下の表の番号。橙＝選択中</p>${M.L.warn.map(w=>`<p style="color:var(--bad);font-size:13px">${esc(w)}</p>`).join('')}</div></div>
<div class="card scroll"><table><thead><tr><th>#</th><th>実施</th><th style="min-width:240px">施策</th><th style="min-width:130px">領域</th><th>効果</th><th>難しさ</th><th>波</th><th style="min-width:200px">主な効果</th></tr></thead><tbody>${ini.map((it,i)=>`<tr><td>${i+1}</td><td><input type="checkbox" style="width:22px;height:22px;min-height:0" data-l="init" data-i="${i}" data-f="on" ${it.on?'checked':''} aria-label="実施する"></td><td>${it.custom?`<input data-l="init" data-i="${i}" data-f="t" value="${esc(it.t)}" aria-label="施策名"><textarea data-l="init" data-i="${i}" data-f="d" placeholder="内容" aria-label="内容" style="margin-top:4px">${esc(it.d)}</textarea>`:`<b>${esc(it.t)}</b><div class="note">${esc(it.d)}</div>`}</td><td>${it.custom?sel(`data-l="init" data-i="${i}" data-f="a" aria-label="領域"`,areaOpts,it.a):esc(AN[it.a])}</td><td>${sel(`data-l="init" data-i="${i}" data-f="imp" data-n="1" aria-label="効果"`,[1,2,3,4,5],it.imp)}</td><td>${sel(`data-l="init" data-i="${i}" data-f="eff" data-n="1" aria-label="難しさ"`,[1,2,3,4,5],it.eff)}</td><td>${sel(`data-l="init" data-i="${i}" data-f="w" data-n="1" aria-label="実施時期"`,[[1,'第1波'],[2,'第2波'],[3,'第3波']],it.w)}</td><td class="note">${it.custom?'効果は試算に含めません（定性効果）'+` <button class="x" data-del="init" data-i="${i}" aria-label="削除">×</button>`:lvText(it.lv)}</td></tr>`).join('')}</tbody></table><div class="row" style="margin-top:10px"><button class="btn p" data-add="init">＋ 独自の施策を追加</button></div></div>`}
const lvText=l=>[l.freed&&`専門スタッフの窓口工数を${Math.round(l.freed*100)}%削減`,l.tta&&`初動時間${Math.round(-l.tta*100)}%短縮`,l.fcr&&`FCR＋${l.fcr}pt`,l.cut&&`処理時間${Math.round(l.cut*100)}%短縮`,l.def&&`受付${Math.round(l.def*100)}%をセルフ化`,l.peak&&`ピーク係数${l.peak}`,l.out&&`${Math.round(l.out*100)}%を委託`,l.gate&&'委託の前提条件'].filter(Boolean).join('、')||'他施策の効果を定着させる基盤';

function vBiz(){const sc=S.biz.scn,M=model(S,sc),T=tornado(S,sc),all=['c','s','a'].map(x=>[x,model(S,x)]);const b='biz.';
 return`<h2>ビジネスケース</h2><p class="lead">選んだ施策の効果を待ち行列モデル（アーランC式）で人員に換算し、36ヶ月のキャッシュフロー、正味現在価値（NPV）、投資回収、感度を計算します。</p>
<div class="row" style="margin-bottom:14px"><div class="seg" role="group" aria-label="シナリオ">${Object.entries(SCN).map(([k,v])=>`<button data-scn="${k}" aria-pressed="${k===sc}">${v.n}</button>`).join('')}</div><span class="note">保守＝施策効果70%・請求割合−15pt、積極＝効果130%・請求割合＋10pt</span></div>
${M.L.warn.length?`<p class="note">${M.L.warn.map(esc).join(' ／ ')}</p>`:''}
<div class="g4" style="margin-bottom:18px">
 <div class="kpi hi"><span>3年間のNPV</span><strong>${man(M.npv)}</strong><span>割引率 ${pct(M.b.disc)}</span></div>
 <div class="kpi hi"><span>投資回収</span><strong>${M.pay?M.pay+'ヶ月目':'36ヶ月以内に回収せず'}</strong><span>初期費用 ${man(M.oneT)}</span></div>
 <div class="kpi"><span>専門スタッフ工数の解放</span><strong>${f1(M.freedF)}人分</strong><span>月 ${man(M.rev)} の売上機会</span></div>
 <div class="kpi"><span>ROI（3年）</span><strong>${(M.roi*100).toFixed(0)}%</strong><span>効果÷費用−1</span></div>
 <div class="kpi"><span>ピーク時応答率</span><strong>${pct(M.af.ans)}</strong><span>現状 ${pct(M.b0.ans)}</span></div>
 <div class="kpi"><span>サービスレベル</span><strong>${pct(M.af.sl)}</strong><span>現状 ${pct(M.b0.sl)}</span></div>
 <div class="kpi"><span>インシデント初動</span><strong>${f1(M.tta2)}分</strong><span>現状 ${M.k.tta}分</span></div>
 <div class="kpi"><span>必要人員（自社／委託）</span><strong>${f1(M.inF)}／${f1(M.outF)}</strong><span>現状 ${f1(M.totF0)}（専門スタッフ含む）</span></div>
</div>
<div class="g2"><div class="card"><h3>累積キャッシュフロー（36ヶ月）</h3>${lineCum(M)}<p class="note">棒＝月次の純効果、線＝累積。1〜4ヶ月目は診断・移行の初期費用</p></div>
<div class="card"><h3>年間コストのブリッジ（定常状態）</h3>${waterfall(M)}<p class="note">青＝減少、橙＝増加。売上機会は解放工数×請求単価×請求できる割合</p></div></div>
<div class="g2"><div class="card"><h3>感度分析（NPV、各前提±20%）</h3>${T.svg}<p class="note">上ほど結果を大きく左右する前提です。提案前に裏付けを取ってください。</p></div>
<div class="card"><h3>シナリオ比較</h3><div class="scroll"><table><thead><tr><th>指標</th>${all.map(([x])=>`<th class="r">${SCN[x].n}</th>`).join('')}</tr></thead><tbody>
${[['NPV（3年）',m=>man(m.npv)],['投資回収',m=>m.pay?m.pay+'ヶ月':'—'],['年間の純効果（定常）',m=>man(m.steady*12)],['解放工数',m=>f1(m.freedF)+'人分'],['ピーク時応答率',m=>pct(m.af.ans)],['FCR',m=>m.fcr2.toFixed(0)+'%'],['初動時間',m=>f1(m.tta2)+'分'],['人員（自社／委託）',m=>f1(m.inF)+'／'+f1(m.outF)]].map(([l,f])=>`<tr><td>${l}</td>${all.map(([,m])=>`<td class="r">${f(m)}</td>`).join('')}</tr>`).join('')}</tbody></table></div></div></div>
<div class="card"><h3>前提条件</h3><div class="g4">${fld(b+'slT','目標サービスレベル（0〜1）','number')}${fld(b+'shr2','改善後シュリンケージ（%）','number')}${fld(b+'cDesk','自社デスク単価（円/人月）','number')}${fld(b+'cOut','委託単価（円/人月）','number')}${fld(b+'cCons','専門スタッフの請求単価（円/月）','number')}${fld(b+'util','解放工数のうち請求できる割合（0〜1）','number')}${fld(b+'fee','運用改善の顧問料（円/月）','number')}${fld(b+'feeM','顧問契約の期間（月）','number')}${fld(b+'dsg','初期費用：診断・設計（円）','number')}${fld(b+'mig','初期費用：移行（円）','number')}${fld(b+'tool','初期費用：ツール導入（円）','number')}${fld(b+'run','ツール運用費（円/月）','number')}${fld(b+'disc','割引率（年・0〜1）','number')}</div></div>`}

/* ---------- proposal ---------- */
function compose(S){const sc=S.biz.scn,M=model(S,sc),A=areaScores(S),m=S.meta,k=S.kpi,on=S.init.filter(i=>i.on),all=A.reduce((x,a)=>x+a.avg,0)/A.length;
 const topObs=[...S.obs].sort((a,b)=>b.imp*b.fr-a.imp*a.fr).slice(0,5);
 const used=new Set(),quote=a=>{const q=S.itv.filter(o=>o.a===a&&!used.has(o.id)).sort((x,y)=>y.p*y.n-x.p*x.n)[0];if(q)used.add(q.id);return q};
 const headline=`${m.desk||'窓口'}を再設計し、専門スタッフ${f1(M.freedF)}人分を本業に戻すことで、3年間で${man(M.npv)}の価値を生み出す`;
 const scqa={s:`${m.desk||'窓口'}は月に電話・チャット${k.calls.toLocaleString()}件、メール・ポータル${k.email.toLocaleString()}件を受けており、受付担当${k.desk}人に加えて専門スタッフが${k.cons}人分の工数を窓口対応に使っている。`,
  c:`ピーク時の応答率は推計${pct(M.b0.ans)}（目標${pct(k.tAns)}）、インシデント初動は${k.tta}分（目標${k.tTta}分）。成熟度は総合${all.toFixed(1)}/5で、特に${A.slice(0,3).map(a=>a.n).join('・')}に課題が集中している。`,
  q:`専門スタッフを受付業務から外しながら、応答とインシデント初動の水準をどう引き上げるか。`,
  a:`${on.filter(i=>i.w===1).slice(0,3).map(i=>i.t).join('、')}を第1波として4ヶ月で立ち上げ、続く第2波で${on.filter(i=>i.w===2).slice(0,2).map(i=>i.t).join('、')||'定着施策'}を進める。${SCN[sc].n}シナリオで投資回収は${M.pay?M.pay+'ヶ月目':'36ヶ月以降'}。`};
 const findings=topObs.map(o=>{const q=quote(o.a);return{t:o.t,b:`根拠：${o.e}`+(q?`／現場の声：「${q.q}」（${q.r}）`:''),a:AN[o.a]}});
 const recs=[1,2,3].map(w=>({w,items:on.filter(i=>i.w===w)})).filter(x=>x.items.length);
 const risks=[{r:'移行期間中の応答品質の一時的な低下',m:'2ヶ月の並行稼働、日次のKPIモニタリング、切替判定基準の事前合意'},{r:'現場の抵抗（専門スタッフが顧客との直接の窓口を手放したがらない）',m:'重要顧客の指名対応ルールを残し、解放された時間の使い道を経営層から明示'}];
 if(M.outF>0)risks.push({r:'委託先での情報管理事故',m:'機密区分に触れない業務設計、守秘体制の審査、委託先の定期監査'});
 if(M.util<.65)risks.push({r:'解放した工数が売上につながらない',m:'営業パイプラインと稼働計画を月次で突合し、請求割合を追跡'});
 risks.push({r:'インシデント判定の誤り（重大案件の見落とし）',m:'判定に迷う場合は上位に上げる原則、四半期ごとの訓練と事後レビュー'});
 const kpis=[['ピーク時応答率',pct(M.b0.ans),pct(M.af.ans)],['サービスレベル（20秒）',pct(M.b0.sl),pct(M.af.sl)],['一次解決率',k.fcr+'%',M.fcr2.toFixed(0)+'%'],['インシデント初動',k.tta+'分',f1(M.tta2)+'分'],['専門スタッフの窓口工数',k.cons+'人分',f1(M.res)+'人分'],['顧客満足度',k.csat,k.tCsat]];
 return{M,A,all,headline,scqa,findings,recs,risks,kpis,sc}}

function vProp(){const P=compose(S),ai=S.ai,m=S.meta,M=P.M;
 const H=ai?.headline||P.headline,ex=ai?.exec||[P.scqa.s,P.scqa.c,P.scqa.q,P.scqa.a];
 const fi=ai?.findings||P.findings.map(f=>({t:f.t,b:f.b}));
 return`<h2>提案書</h2><p class="lead">入力内容から自動で組み立てています。数値はステップ7の${SCN[P.sc].n}シナリオです。「AIで文章を仕上げる」を押すと、外部AIにデータを送信して文章を整えます（計算表の数値は変えません。AI文章は確認が必要です）。</p>
<div class="row" style="margin-bottom:16px"><button class="btn o" id="bAi">AIで文章を仕上げる</button>${ai?'<button class="btn" id="bAiClr">自動作成の文章に戻す</button>':''}<button class="btn p" id="bDl">提案書をファイルで書き出す</button><button class="btn" id="bCopy">テキストをコピー</button><span class="note" id="aiSt"></span></div>
<article class="card" id="prop" style="padding:32px clamp(18px,4vw,48px)">${propHTML(P,H,ex,fi,ai)}</article>`}
function propHTML(P,H,ex,fi,ai){const m=S.meta,M=P.M;
 return`<p class="note">${esc(m.date)}｜${esc(m.consultant)}</p><h1 style="font-size:clamp(24px,3vw,34px)">${esc(m.client)} 御中<br>${esc(m.desk)} 改善のご提案</h1>
<div style="background:var(--navy);color:#fff;padding:18px 22px;border-radius:8px;margin:18px 0"><div class="note" style="color:#a9bed4">結論</div><div style="font-size:19px;font-weight:700">${esc(H)}</div></div>
<h2 style="font-size:21px;margin-top:28px">1. エグゼクティブサマリー</h2>${ex.map((t,i)=>`<p><b>${['現状','課題','論点','提言'][i]||''}</b>　${esc(t)}</p>`).join('')}
<div class="g4" style="margin:16px 0">${[['3年間のNPV',man(M.npv)],['投資回収',M.pay?M.pay+'ヶ月目':'—'],['専門スタッフ工数の解放',f1(M.freedF)+'人分'],['インシデント初動',P.M.k.tta+'→'+f1(M.tta2)+'分']].map(([l,v])=>`<div class="kpi hi"><span>${l}</span><strong>${v}</strong></div>`).join('')}</div>
<h2 style="font-size:21px;margin-top:28px">2. 現状診断</h2><div class="g2"><div><h3>KPIと目標の差</h3>${kpiGap(M)}</div><div><h3>成熟度（総合 ${P.all.toFixed(1)}/5）</h3>${hbar(AREAS.map(a=>{const v=S.mat[a.k],x=v.reduce((p,q)=>p+q,0)/3;return{l:a.n,v:x,tg:3.5,s:x.toFixed(1),o:x<2.5}}),5)}</div></div>
<h2 style="font-size:21px;margin-top:28px">3. 主要な発見</h2>${fi.map((f,i)=>`<div style="border-left:4px solid var(--or);padding:4px 0 4px 14px;margin:12px 0"><b>${i+1}. ${esc(f.t)}</b><div style="font-size:14px;color:var(--mute)">${esc(f.b)}</div></div>`).join('')}
<h3>課題の優先順位</h3>${hbar(P.A.map(a=>({l:a.n,v:a.score,s:a.score,o:a.score>=50})),100)}
<h2 style="font-size:21px;margin-top:28px">4. 提言</h2>${ai?.recs?ai.recs.map(r=>`<h3>${esc(r.t)}</h3><p>${esc(r.b)}</p>`).join(''):P.recs.map(r=>`<h3>第${r.w}波（${r.w===1?'0〜6ヶ月':r.w===2?'4〜12ヶ月':'9〜18ヶ月'}）</h3><ul>${r.items.map(i=>`<li><b>${esc(i.t)}</b>：${esc(i.d)}（${lvText(i.lv)}）</li>`).join('')}</ul>`).join('')}
<h3>効果×難しさ</h3><div style="max-width:560px">${matrix(S.init.filter(i=>i.on))}</div>
<h2 style="font-size:21px;margin-top:28px">5. ロードマップ</h2>${gantt(S.init)}
<h2 style="font-size:21px;margin-top:28px">6. ビジネスケース（${SCN[P.sc].n}シナリオ）</h2><div class="g2"><div>${lineCum(M)}</div><div>${waterfall(M)}</div></div>
<div class="scroll"><table><thead><tr><th>指標</th><th class="r">現状</th><th class="r">目標（12ヶ月後）</th></tr></thead><tbody>${P.kpis.map(r=>`<tr><td>${r[0]}</td><td class="r">${esc(r[1])}</td><td class="r">${esc(r[2])}</td></tr>`).join('')}</tbody></table></div>
<p class="note">前提：初期費用${man(M.oneT)}、顧問料${man(M.b.fee)}/月×${M.b.feeM}ヶ月、請求単価${man(M.b.cCons)}/月、請求できる割合${pct(M.util)}、割引率${pct(M.b.disc)}。試算であり成果を保証するものではありません。</p>
<h2 style="font-size:21px;margin-top:28px">7. リスクと対策</h2><div class="scroll"><table><thead><tr><th>リスク</th><th>対策</th></tr></thead><tbody>${(ai?.risks||P.risks).map(r=>`<tr><td>${esc(r.r)}</td><td>${esc(r.m)}</td></tr>`).join('')}</tbody></table></div>
<h2 style="font-size:21px;margin-top:28px">8. 推進体制と次のステップ</h2><p>御社のプロジェクト責任者1名と、当方の統括コンサルタント・業務改善・データ担当の3名で推進し、月次の運営会議でKPIと施策の進捗を確認します。</p><ol><li>本提案内容と前提条件の確認（1週間）</li><li>第1波施策の詳細設計と委託先RFP（4週間）</li><li>移行・並行稼働と切替判定（6〜8週間）</li></ol>`}

const VIEWS=[vMeta,vKpi,vObs,vItv,vMat,vIssues,vBiz,vProp];
function renderView(state,step){S=state;return VIEWS[step]();}
export {STEPS,renderView,compose,kpiGap};
