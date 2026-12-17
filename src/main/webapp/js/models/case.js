import {uid,clone,today} from '../utils/format.js';
import {AREAS,LIB} from './reference.js';
/* ================= sample case ================= */
function sample(){return{
 id:uid(),updated:Date.now(),
 meta:{client:'シールドリスク株式会社',industry:'セキュリティリスクコンサルティング',desk:'セキュリティ相談・受付デスク',consultant:'Alex CX Advisory',date:today(),scope:'官公庁・防衛関連企業・一般企業からの問い合わせ受付（電話・チャット・メール・ポータル）',goal:'専門スタッフが受付業務から離れ、インシデント初動を15分以内にする',sample:true},
 kpi:{calls:3000,aht:600,email:1800,emin:8,desk:7,cons:3.5,fcr:60,hours:200,peak:1.2,shr:30,tta:45,csat:3.5,
  tAns:.9,tSl:.8,tFcr:.75,tTta:15,tCsat:4.2},
 obs:[
  {id:uid(),a:'triage',t:'問い合わせの約4割がデスクを通らず、担当者個人の携帯・メールに直接届く',e:'受付記録50件と担当者の着信履歴を突合。記録のない受付が約4割',imp:3,fr:3},
  {id:uid(),a:'triage',t:'重大度の判定基準がなく、インシデント初動まで平均45分',e:'過去3ヶ月のインシデント対応記録12件の受付〜初動時刻',imp:3,fr:2},
  {id:uid(),a:'security',t:'防衛・官公庁案件と一般企業の問い合わせが同じ窓口・同じ担当で混在',e:'受付画面とメールボックスの確認。区分欄なし',imp:3,fr:3},
  {id:uid(),a:'knowledge',t:'日程調整・報告書再送・請求確認などの定型依頼が全体の約3割',e:'受付50件の用件分類',imp:2,fr:3},
  {id:uid(),a:'knowledge',t:'過去回答・テンプレートが案件フォルダに分散し、毎回ゼロから回答',e:'回答作成の観察（平均12分の検索時間）',imp:2,fr:3},
  {id:uid(),a:'wfm',t:'月曜午前と大型の脆弱性公表日に受付が集中し、応答率が落ちる',e:'電話システムの時間帯別ログ（直近8週）',imp:2,fr:2},
  {id:uid(),a:'strategy',t:'月次で見ているのは受付件数のみで、応答時間・解決率を測っていない',e:'月次報告資料の確認',imp:2,fr:3}
 ],
 itv:[
  {id:uid(),r:'専門スタッフ（コンサル等）',n:6,a:'triage',q:'客先作業中でも携帯が鳴り、日程調整の電話にまで出ている',p:3},
  {id:uid(),r:'専門スタッフ（コンサル等）',n:6,a:'triage',q:'本当に急ぎのインシデントかどうか、電話を受けるまで分からない',p:3},
  {id:uid(),r:'受付担当',n:4,a:'knowledge',q:'過去に同じ質問があったか探すのに時間がかかり、保留が長くなる',p:2},
  {id:uid(),r:'受付担当',n:4,a:'security',q:'この問い合わせを誰が見てよいのか、毎回担当者に確認している',p:2},
  {id:uid(),r:'管理者・責任者',n:2,a:'wfm',q:'月曜と脆弱性ニュースの日は回らないが、増員の根拠を出せない',p:2},
  {id:uid(),r:'経営層',n:1,a:'strategy',q:'コンサルの稼働率が伸びない理由の一つが窓口対応だと感じている',p:3},
  {id:uid(),r:'顧客',n:3,a:'triage',q:'担当者につながるまで何度もかけ直した。夜間の連絡先が分からない',p:3},
  {id:uid(),r:'関連部署',n:2,a:'tech',q:'問い合わせの件数や内容を後から集計できない',p:2}
 ],
 mat:{strategy:[2,2,2],wfm:[2,1,2],people:[3,2,2],quality:[2,2,2],knowledge:[2,1,2],tech:[3,2,2],triage:[2,2,1],security:[4,3,3]},
 init:LIB.map(l=>({...clone(l),id:uid(),on:l.c!=='I10'})),
 biz:{scn:'s',slT:.8,shr2:28,cDesk:550000,cOut:480000,fee:400000,feeM:12,dsg:3000000,mig:5000000,tool:2000000,cCons:1500000,util:.7,disc:.08,run:600000},
 ai:null
}}
function blank(){const s=sample();s.meta={client:'',industry:'',desk:'',consultant:'Alex CX Advisory',date:today(),scope:'',goal:'',sample:false};s.obs=[];s.itv=[];
 for(const a of AREAS)s.mat[a.k]=[3,3,3];s.init.forEach(i=>i.on=false);s.ai=null;return s}
export {sample,blank};
