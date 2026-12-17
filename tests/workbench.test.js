import test from 'node:test';
import assert from 'node:assert/strict';
import {sample,blank} from '../src/main/webapp/js/models/case.js';
import {validCase,validAI,boundNumber} from '../src/main/webapp/js/models/validation.js';
import {model,areaScores} from '../src/main/webapp/js/services/diagnosis.js';
import {renderView,compose,STEPS} from '../src/main/webapp/js/views/screens.js';
import {writeCases,readCases} from '../src/main/webapp/js/models/localCaseDao.js';
import {handleProposal} from '../server/controllers/ProposalController.js';

test('original sample baseline and three scenarios',()=>{
 const c=sample(),m=model(c,'s');
 assert.equal(m.months.length,36);
 assert.ok(Math.abs(m.npv-41321621.07409789)<.01);
 assert.ok(m.af.sl>=c.biz.slT);
 assert.ok(Number.isFinite(model(c,'c').npv));
 assert.ok(Number.isFinite(model(c,'a').npv));
 assert.equal(areaScores(c).length,8);
});
test('8 screen templates and proposal composition',()=>{
 for(const c of [sample(),blank()]){for(let i=0;i<STEPS.length;i++)assert.ok(renderView(c,i).includes('<h2>'));assert.equal(compose(c).M.months.length,36)}
});
test('escaping customer content',()=>{
 const c=sample();c.meta.client='<img src=x onerror=alert(1)>';assert.ok(renderView(c,0).includes('&lt;img'));
 assert.ok(!renderView(c,7).includes('<img src=x onerror=alert(1)>'));
});
test('record format and limits',()=>{
 const c=sample();assert.ok(validCase(c));assert.ok(validCase(blank()));assert.ok(validCase(JSON.parse(JSON.stringify(c))));
 c.kpi.shr=100;assert.equal(validCase(c),false);assert.equal(boundNumber('kpi.shr',100),95);assert.equal(boundNumber('kpi.aht',0),1);
 assert.equal(validAI({headline:'bad'}),false);
});
test('local storage round-trip',()=>{
 const map=new Map();globalThis.localStorage={getItem:k=>map.get(k),setItem:(k,v)=>map.set(k,v)};
 const c=sample();writeCases([c]);assert.deepEqual(readCases(),[c]);delete globalThis.localStorage;
});
test('AI endpoint returns 405 or disabled response without contacting provider',async()=>{
 let status,body;const response={setHeader(){},status(n){status=n;return this},json(o){body=o;return this}};
 await handleProposal({method:'GET',headers:{}},response);assert.equal(status,405);
 const keys=['AI_ALLOWED_USER_IDS','AI_GATEWAY_API_KEY','AI_GATEWAY_MODEL','SUPABASE_URL','SUPABASE_PUBLISHABLE_KEY'];const old=Object.fromEntries(keys.map(k=>[k,process.env[k]]));
 try{for(const k of keys)delete process.env[k];await handleProposal({method:'POST',headers:{},body:{data:{}}},response);assert.equal(status,503);assert.ok(body.error);}
 finally{for(const k of keys){if(old[k]!==undefined)process.env[k]=old[k];}}
});
test('AI authorization gate refuses unknown user before provider call',async()=>{
 const keys=['AI_ALLOWED_USER_IDS','AI_GATEWAY_API_KEY','AI_GATEWAY_MODEL','SUPABASE_URL','SUPABASE_PUBLISHABLE_KEY'];const old=Object.fromEntries(keys.map(k=>[k,process.env[k]]));
 const oldFetch=globalThis.fetch;let calls=0,status;const response={setHeader(){},status(n){status=n;return this},json(){return this}};
 try{
  Object.assign(process.env,{AI_ALLOWED_USER_IDS:'allowed',AI_GATEWAY_API_KEY:'mock-only',AI_GATEWAY_MODEL:'mock/model',SUPABASE_URL:'https://example.supabase.co',SUPABASE_PUBLISHABLE_KEY:'sb_publishable_mock'});
  globalThis.fetch=async url=>{calls++;assert.ok(url.endsWith('/auth/v1/user'));return {ok:true,json:async()=>({id:'other'})};};
  await handleProposal({method:'POST',headers:{authorization:'Bearer mock'},body:{data:{}}},response);assert.equal(status,403);assert.equal(calls,1);
 }finally{globalThis.fetch=oldFetch;for(const k of keys){if(old[k]===undefined)delete process.env[k];else process.env[k]=old[k];}}
});
