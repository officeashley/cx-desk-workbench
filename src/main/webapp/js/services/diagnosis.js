import {AREAS,SCN,ramp} from '../models/reference.js';
/* ================= engine ================= */
function eb(A,N){let B=1;for(let k=1;k<=Math.min(N,10000);k++)B=A*B/(k+A*B);return B}
function ec(A,N){if(N<=A)return 1;if(N>10000) return 1;const B=eb(A,N);return N*B/(N-A*(1-B))}
function m1(A,N,aht){if(N<=A||N<1)return{sl:.05,ans:.45};const C=ec(A,N);return{sl:1-C*Math.exp(-(N-A)*20/aht),ans:1-C*Math.exp(-(N-A)*90/aht)}}
function met(A,n,aht){const f=Math.floor(n),r=n-f,a=m1(A,f,aht),b=m1(A,f+1,aht);return{sl:a.sl*(1-r)+b.sl*r,ans:a.ans*(1-r)+b.ans*r}}

function levers(s,scn){const m=SCN[scn].m,on=s.init.filter(i=>i.on);let def=0,cutK=1,fcr=0,peak=0,ttaK=1,freed=0,out=0,gate=on.some(i=>i.lv.gate);
 for(const i of on){const l=i.lv;def+=(l.def||0)*m;if(l.cut)cutK*=1-l.cut*m;fcr+=(l.fcr||0)*m;peak+=(l.peak||0)*m;if(l.tta)ttaK*=1+Math.max(-.95,l.tta*m);if(l.freed)freed=Math.max(freed,Math.min(.95,l.freed*Math.min(m,1.1)));if(l.out)out=Math.min(.7,l.out*m)}
 const warn=[];if(out&&!gate){out=out*.5;warn.push('外部委託を選んでいますが、前提となる「機密区分の受付手順と権限設計」が選ばれていません。委託できる範囲を半分にして計算しています。')}
 return{def:Math.min(def,.5),cut:1-cutK,fcr,peak,ttaK,freed,out,warn}}

function model(s,scn,ovr){const k={...s.kpi,...(ovr?.kpi||{})},b={...s.biz,...(ovr?.biz||{})},L=levers(s,scn);
 const util=Math.max(0,Math.min(1,b.util+SCN[scn].util)),H=Math.max(k.hours,1),prod=160;
 const eF=(e,min,sh)=>e*min/60/(prod*(1-sh/100));
 const tr=(c,a,p)=>c/H*a/3600*p;
 const totF0=k.desk+k.cons,eF0=eF(k.email,k.emin,k.shr),vF0=Math.max(.1,totF0-eF0);
 const A0=tr(k.calls,k.aht,k.peak),b0=met(A0,vF0*prod*(1-k.shr/100)/H,k.aht);
 const fcr2=Math.min(95,k.fcr+L.fcr),fresh=k.calls/(1+(1-k.fcr/100));
 const c2=fresh*(1-L.def)*(1+(1-fcr2/100)),a2=k.aht*(1-L.cut),p2=Math.max(1,k.peak+L.peak),A2=tr(c2,a2,p2);
 let N=Math.max(1,Math.ceil(A2));while(N<400&&m1(A2,N,a2).sl<b.slT)N++;
 if(N>=400||vF0*prod*(1-k.shr/100)/H>10000) L.warn.push('モデルの適用範囲を超える可能性があります。必要人員・応答指標・収益の試算は精査してください。');
 const af=m1(A2,N,a2),vF2=N*H/(prod*(1-b.shr2/100));
 const e2=k.email*(1-L.def),emin2=k.emin*(1-L.cut),eF2=eF(e2,emin2,b.shr2);
 const fte2=vF2+eF2,outF=fte2*L.out,inF=fte2-outF,res=k.cons*(1-L.freed),freedF=k.cons-res;
 const cost0=k.desk*b.cDesk,run2=inF*b.cDesk+outF*b.cOut+b.run,rev=freedF*b.cCons*util;
 const steady=cost0-run2+rev;
 const one=m=>(m<=2?b.dsg/2:0)+(m===3||m===4?b.mig/2:0)+(m===3?b.tool:0);
 const months=[];let cum=0,npv=0,pay=null,ben=0,cst=0;
 for(let m=1;m<=36;m++){const r=ramp(m),fee=m<=b.feeM?b.fee:0,bene=r*steady,c=fee+one(m)+(m<=2?b.run*0:0);const net=bene-c;cum+=net;npv+=net/Math.pow(1+b.disc,m/12);ben+=bene;cst+=c;if(pay===null&&cum>=0&&m>2)pay=m;months.push({m,net,cum,bene,c})}
 const oneT=b.dsg+b.mig+b.tool,tta2=k.tta*L.ttaK;
 return{k,b,L,util,b0,af,c2,a2,fcr2,fte2,inF,outF,res,freedF,totF0,cost0,run2,rev,steady,months,npv,pay,roi:cst?(ben-cst)/cst:0,oneT,tta2,y3:cum}}

function areaScores(s){return AREAS.map(a=>{const v=s.mat[a.k]||[3,3,3],avg=v.reduce((x,y)=>x+y,0)/v.length;
 const ob=s.obs.filter(o=>o.a===a.k),iv=s.itv.filter(o=>o.a===a.k);
 const os=ob.reduce((x,o)=>x+o.imp*o.fr,0),is=iv.reduce((x,o)=>x+o.p*Math.min(3,1+Math.log2(1+(+o.n||1))),0);
 const score=Math.min(100,Math.round((5-avg)/4*45+Math.min(35,os*2.2)+Math.min(20,is*1.6)));
 return{...a,avg,ob,iv,score}}).sort((x,y)=>y.score-x.score)}
export {eb,ec,m1,met,levers,model,areaScores};
