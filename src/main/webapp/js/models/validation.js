import {sample} from './case.js';
import {AREAS,SCN,ROLES} from './reference.js';
const defaults=sample();
const numRules={
 'kpi.calls':[0,10000000], 'kpi.email':[0,10000000],
 'kpi.aht':[1,86400], 'kpi.emin':[0,1440], 'kpi.hours':[1,744],
 'kpi.peak':[1,10], 'kpi.desk':[0,10000], 'kpi.cons':[0,10000],
 'kpi.shr':[0,95], 'kpi.fcr':[0,100], 'kpi.tta':[0,100000],
 'kpi.csat':[0,5], 'kpi.tAns':[0,1], 'kpi.tSl':[0,1],
 'kpi.tFcr':[0,1], 'kpi.tTta':[0,100000], 'kpi.tCsat':[0,5],
 'biz.slT':[0,1], 'biz.shr2':[0,95], 'biz.util':[0,1], 'biz.disc':[0,1],
 'biz.feeM':[0,36], 'biz.cDesk':[0,1e9], 'biz.cOut':[0,1e9],
 'biz.cCons':[0,1e9], 'biz.fee':[0,1e9], 'biz.dsg':[0,1e10],
 'biz.mig':[0,1e10], 'biz.tool':[0,1e10], 'biz.run':[0,1e9]
};
export function boundNumber(path,value){const [lo,hi]=numRules[path]||[0,1e10];const n=Number(value);return Math.max(lo,Math.min(hi,Number.isFinite(n)?n:lo));}
const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const str=x=>typeof x==='string'&&x.length<=50000;
const validId=x=>typeof x==='string'&&/^[a-zA-Z0-9_-]{1,80}$/.test(x);
const numeric=(x,min,max)=>typeof x==='number'&&Number.isFinite(x)&&x>=min&&x<=max;
const area=x=>AREAS.some(a=>a.k===x);
const pair=(x,a,b)=>obj(x)&&str(x[a])&&str(x[b]);
export function validAI(x){return obj(x)&&str(x.headline)&&Array.isArray(x.exec)&&x.exec.length===4&&x.exec.every(str)&&['findings','recs','risks'].every(k=>Array.isArray(x[k])&&x[k].length<=20&&x[k].every(r=>k==='risks'?pair(r,'r','m'):pair(r,'t','b')));}
export function validCase(c){
 if(!obj(c)||!validId(c.id)||!numeric(c.updated,0,9e15)||!obj(c.meta)||!obj(c.kpi)||!obj(c.biz)||!obj(c.mat))return false;
 if(!Object.keys(defaults.meta).every(k=>k==='sample'?typeof c.meta[k]==='boolean':str(c.meta[k])))return false;
 for(const [path,[min,max]] of Object.entries(numRules)){const [group,key]=path.split('.');if(!numeric(c[group][key],min,max))return false;}
 if(!Object.hasOwn(SCN,c.biz.scn)||!AREAS.every(a=>Array.isArray(c.mat[a.k])&&c.mat[a.k].length===3&&c.mat[a.k].every(v=>numeric(v,1,5))))return false;
 const lists=['obs','itv','init'];if(!lists.every(k=>Array.isArray(c[k])&&c[k].length<=1000&&c[k].every(x=>obj(x)&&validId(x.id)&&area(x.a))))return false;
 if(!c.obs.every(x=>str(x.t)&&str(x.e)&&numeric(x.imp,1,3)&&numeric(x.fr,1,3)))return false;
 if(!c.itv.every(x=>ROLES.includes(x.r)&&str(x.q)&&numeric(x.n,0,1e6)&&numeric(x.p,1,3)))return false;
 if(!c.init.every(x=>str(x.c)&&str(x.t)&&str(x.d)&&typeof x.on==='boolean'&&numeric(x.imp,1,5)&&numeric(x.eff,1,5)&&numeric(x.w,1,3)&&obj(x.lv)&&Object.entries(x.lv).every(([k,v])=>['freed','tta','fcr','peak','cut','def','gate','out'].includes(k)&&numeric(v,...({freed:[0,1],tta:[-.95,0],fcr:[0,20],peak:[-1,0],cut:[0,.5],def:[0,.5],gate:[0,1],out:[0,.7]}[k])))))return false;
 return c.ai===null||validAI(c.ai);
}
