import {esc,man,pct,f1} from '../utils/format.js';
import {model} from '../services/diagnosis.js';
/* ================= charts (SVG strings) ================= */
function hbar(rows,max,opt={}){return rows.map(r=>`<div class="bar"><span>${esc(r.l)}</span><div class="t"><i class="${r.o?'o':''}" style="width:${Math.max(0,Math.min(100,r.v/max*100))}%"></i>${r.tg!=null?`<b style="left:${Math.min(100,r.tg/max*100)}%"></b>`:''}</div><span class="num" style="text-align:right">${esc(r.s??r.v)}</span></div>`).join('')}
function matrix(items){const W=560,H=380,p=44,x=v=>p+(v-.5)/5*(W-p-14),y=v=>H-p-(v-.5)/5*(H-p-14);
 let s=`<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="効果と難易度のマトリクス"><rect x="${p}" y="14" width="${(W-p-14)/2}" height="${(H-p-14)/2}" fill="rgba(232,101,10,.08)"/>`;
 s+=`<line x1="${p}" y1="${H-p}" x2="${W-14}" y2="${H-p}" stroke="var(--line)"/><line x1="${p}" y1="14" x2="${p}" y2="${H-p}" stroke="var(--line)"/><line x1="${x(3)}" y1="14" x2="${x(3)}" y2="${H-p}" stroke="var(--line)" stroke-dasharray="4 4"/><line x1="${p}" y1="${y(3)}" x2="${W-14}" y2="${y(3)}" stroke="var(--line)" stroke-dasharray="4 4"/>`;
 s+=`<text x="${(p+W)/2}" y="${H-10}" text-anchor="middle" font-size="12">実行の難しさ →</text><text x="14" y="${H/2}" font-size="12" transform="rotate(-90 14 ${H/2})" text-anchor="middle">効果 →</text><text x="${p+8}" y="30" font-size="12" fill="#e8650a" font-weight="700">すぐ取り組む</text><text x="${W-20}" y="30" font-size="12" text-anchor="end">計画して取り組む</text>`;
 const seen={};items.forEach((it,i)=>{const key=it.imp+'-'+it.eff,n=seen[key]=(seen[key]||0)+1,dx=(n-1)*16,cx=x(it.eff)+dx-8,cy=y(it.imp);s+=`<circle cx="${cx}" cy="${cy}" r="11" fill="${it.on?'#e8650a':'#9fb3c8'}"/><text x="${cx}" y="${cy+4}" text-anchor="middle" font-size="10" fill="#fff" style="fill:#fff">${i+1}</text>`});
 return s+'</svg>'}
function lineCum(M,W=640,H=260){const p=56,vals=M.months.map(x=>x.cum),mn=Math.min(0,...vals),mx=Math.max(1,...vals),x=i=>p+i*(W-p-12)/35,y=v=>12+(mx-v)/(mx-mn)*(H-40);
 let s=`<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="累積キャッシュフロー">`;
 for(let k=0;k<=4;k++){const v=mn+(mx-mn)*k/4;s+=`<line x1="${p}" x2="${W-12}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)"/><text x="${p-6}" y="${y(v)+4}" font-size="11" text-anchor="end">${esc(man(v).replace('円',''))}</text>`}
 s+=`<line x1="${p}" x2="${W-12}" y1="${y(0)}" y2="${y(0)}" stroke="currentColor" stroke-width="1.2"/>`;
 [12,24,36].forEach(m=>s+=`<text x="${x(m-1)}" y="${H-8}" font-size="11" text-anchor="middle">${m}ヶ月</text>`);
 M.months.forEach((d,i)=>{const h=Math.abs(y(d.net)-y(0));s+=`<rect x="${x(i)-5}" y="${d.net>=0?y(d.net):y(0)}" width="10" height="${Math.max(1,h)}" fill="${d.net>=0?'#4fb3e8':'#c9d3de'}"/>`});
 s+=`<polyline points="${vals.map((v,i)=>x(i)+','+y(v)).join(' ')}" fill="none" stroke="#e8650a" stroke-width="3"/>`;
 if(M.pay){const i=M.pay-1;s+=`<circle cx="${x(i)}" cy="${y(vals[i])}" r="5" fill="#e8650a"/><text x="${x(i)+8}" y="${y(vals[i])-8}" font-size="12" font-weight="700" fill="#e8650a" style="fill:#e8650a">回収 ${M.pay}ヶ月目</text>`}
 return s+'</svg>'}
function waterfall(M,W=640,H=280){const a=M.cost0*12,dIn=(M.k.desk-M.inF)*M.b.cDesk*12,dOut=M.outF*M.b.cOut*12,run=M.b.run*12,rev=M.rev*12;
 const steps=[['現状の窓口費',a,'t'],['自社人員の減少',-dIn,'d'],['委託費',dOut,'u'],['ツール運用費',run,'u'],['改善後の窓口費',a-dIn+dOut+run,'t'],['売上機会',-rev,'d'],['実質コスト',a-dIn+dOut+run-rev,'t']];
 const vals=[];let cur=0;steps.forEach(([l,v,t])=>{if(t==='t'){vals.push([0,v]);cur=v}else{vals.push([cur,cur+v]);cur+=v}});
 const mx=Math.max(...vals.flat()),mn=Math.min(0,...vals.flat()),p=10,bw=(W-p*2)/steps.length,y=v=>20+(mx-v)/(mx-mn)*(H-70);
 let s=`<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="年間コストのブリッジ"><line x1="0" x2="${W}" y1="${y(0)}" y2="${y(0)}" stroke="var(--line)"/>`;
 steps.forEach(([l,v,t],i)=>{const[a1,b1]=vals[i],top=y(Math.max(a1,b1)),h=Math.max(2,Math.abs(y(a1)-y(b1))),cx=p+i*bw+bw/2,col=t==='t'?'#10223a':v<0?'#4fb3e8':'#e8650a';
  s+=`<rect x="${cx-bw*.32}" y="${top}" width="${bw*.64}" height="${h}" fill="${col}"/><text x="${cx}" y="${top-6}" font-size="11" text-anchor="middle" font-weight="700">${esc(man(t==='t'?v:Math.abs(v)).replace('円',''))}</text><text x="${cx}" y="${H-28}" font-size="11" text-anchor="middle">${esc(l.slice(0,6))}</text><text x="${cx}" y="${H-14}" font-size="11" text-anchor="middle">${esc(l.slice(6))}</text>`});
 return s+'</svg>'}
function tornado(s,scn){const base=model(s,scn).npv,vars=[['請求できる割合','biz','util',.2],['コンサル請求単価','biz','cCons',.2],['自社デスク単価','biz','cDesk',.2],['委託単価','biz','cOut',.2],['受付件数','kpi','calls',.2],['処理時間（AHT）','kpi','aht',.2],['初期費用','biz','dsg',.2]];
 const r=vars.map(([l,g,k,d])=>{const v=(g==='kpi'?s.kpi:s.biz)[k];const lo=model(s,scn,{[g]:{[k]:v*(1-d)}}).npv,hi=model(s,scn,{[g]:{[k]:v*(1+d)}}).npv;if(k==='dsg'){const lo2=model(s,scn,{biz:{dsg:v*(1-d),mig:s.biz.mig*(1-d),tool:s.biz.tool*(1-d)}}).npv,hi2=model(s,scn,{biz:{dsg:v*(1+d),mig:s.biz.mig*(1+d),tool:s.biz.tool*(1+d)}}).npv;return{l,lo:lo2,hi:hi2}}return{l,lo,hi}}).sort((a,b)=>Math.abs(b.hi-b.lo)-Math.abs(a.hi-a.lo));
 const W=640,rowH=30,H=r.length*rowH+40,lw=150,mn=Math.min(base,...r.map(x=>Math.min(x.lo,x.hi))),mx=Math.max(base,...r.map(x=>Math.max(x.lo,x.hi))),x=v=>lw+(v-mn)/((mx-mn)||1)*(W-lw-70);
 let o=`<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="感度分析"><line x1="${x(base)}" x2="${x(base)}" y1="10" y2="${H-24}" stroke="currentColor"/><text x="${x(base)}" y="${H-8}" font-size="11" text-anchor="middle">基準 ${esc(man(base))}</text>`;
 r.forEach((d,i)=>{const yy=14+i*rowH,a=Math.min(d.lo,d.hi),b=Math.max(d.lo,d.hi);o+=`<text x="${lw-8}" y="${yy+15}" font-size="12" text-anchor="end">${esc(d.l)}</text><rect x="${x(a)}" y="${yy+2}" width="${Math.max(2,x(b)-x(a))}" height="${rowH-10}" fill="#4fb3e8"/><rect x="${x(Math.min(d.lo,base))}" y="${yy+2}" width="${Math.abs(x(d.lo)-x(base))}" height="${rowH-10}" fill="${d.lo<base?'#e8650a':'#4fb3e8'}" opacity=".85"/><text x="${x(b)+6}" y="${yy+15}" font-size="11">${esc(man(b-a).replace('円',''))}幅</text>`});
 return{svg:o+'</svg>',rows:r,base}}
function gantt(init){const on=init.filter(i=>i.on),W={1:[1,6],2:[4,12],3:[9,18]};const rows=[['現地診断・課題分析',0,1.2,'p'],['施策設計・委託先選定',1.2,2.4,'p'],['移行・並行稼働',2.4,4,'p']].concat(on.map(i=>{const[a,b]=W[i.w]||W[1];return[i.t,a+((i.eff-1)*.3),Math.min(18,b+(i.eff-3)*.5),'w'+i.w]}));
 return`<div style="display:grid;grid-template-columns:15em minmax(0,1fr);gap:4px 10px;font-size:13px"><div></div><div style="display:grid;grid-template-columns:repeat(6,1fr);color:var(--mute);font-size:12px"><span>1月</span><span>4月</span><span>7月</span><span>10月</span><span>13月</span><span>16月</span></div>${rows.map(([l,a,b,c])=>`<div>${esc(l)}</div><div style="position:relative;height:20px;background:var(--soft);border-radius:4px"><i style="position:absolute;top:0;bottom:0;left:${a/18*100}%;width:${Math.max(2,(b-a)/18*100)}%;border-radius:4px;background:${c==='p'?'#10223a':c==='w1'?'#e8650a':c==='w2'?'#4fb3e8':'#9fb3c8'}"></i></div>`).join('')}</div><p class="note">濃紺＝準備・移行、橙＝第1波（0〜6ヶ月）、青＝第2波（4〜12ヶ月）、灰＝第3波</p>`}
export {hbar,matrix,lineCum,waterfall,tornado,gantt};
