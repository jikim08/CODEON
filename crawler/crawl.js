import { categories, kstDate } from './seed.js';
// Crawl a publicly accessible event index. Strict matching avoids guessing dates or generating listings.
const decode=s=>s.replace(/&(?:amp|lt|gt|quot|apos|nbsp|#39);|&#(?:x[0-9a-f]+|\d+);/gi,m=>{const named={'&amp;':'&','&lt;':'<','&gt;':'>','&quot;':'"','&apos;':"'",'&#39;':"'",'&nbsp;':' '};if(named[m])return named[m];try{return String.fromCodePoint(m[2].toLowerCase()==='x'?parseInt(m.slice(3,-1),16):Number(m.slice(2,-1)))}catch{return ' '}});
const clean=s=>decode(s).replace(/\s+/g,' ').trim();
const textFromHTML=s=>clean(s.replace(/<(script|style|noscript)\b[^>]*>[\s\S]*?<\/\1>/gi,' ').replace(/<[^>]+>/g,' '));
const dateMatches=s=>[...s.matchAll(/(20\d{2})\s*(?:년|[.\/-])\s*(\d{1,2})\s*(?:월|[.\/-])\s*(\d{1,2})\s*(?:일)?/g)].map(m=>m[1]+'-'+m[2].padStart(2,'0')+'-'+m[3].padStart(2,'0'));
const labels=['접수 기간','대회 기간','진행 방식','주최·주관','주최','주관','팀 구성','참가 자격','참가 대상','장소','신청 방법','심사 방식','공모 주제','주제','주요 일정','상금','시상','공식 홈페이지'];
const nextLabel = new RegExp('\\s+(?:'+labels.map(l=>l.replace(/[.*+?^$\{\}()|[\]\\]/g,'\\$&')).join('|')+')\\s+');
function readSection(body,target){
 const at=body.search(target);if(at<0)return '공고 확인';
 const match=body.slice(at).match(target);const rest=body.slice(at+match[0].length).replace(/^\s*[:：]\s*/,'').trim();return clean(rest.split(nextLabel)[0]).slice(0,200)||'공고 확인';
}
async function fetchText(url){const r=await fetch(url,{headers:{'User-Agent':'CodeOn contest index (public event metadata)','Accept':'text/html'},signal:AbortSignal.timeout(12000)});if(!r.ok)throw Error('HTTP '+r.status);return r.text();}
function categoryFor(title){return /게임|게임잼/i.test(title)?'게임':/보안|CTF/i.test(title)?'보안':/해커톤|hackathon/i.test(title)?'해커톤':/AI|데이터/i.test(title)?'AI·데이터':/창업/i.test(title)?'창업·아이디어':'SW·개발'}
export function parseDetailHTML(raw,url,existing=[],now=kstDate()){
 const heading=textFromHTML(raw.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i)?.[1]||'');
 const content=raw.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i)?.[1]||raw;
 const body=textFromHTML(content);
 if(!heading||!/(AI|해커톤|개발|소프트웨어|데이터|게임|보안|메이커톤|코딩|SW|앱)/i.test(heading+' '+body.slice(0,300))||!/대회|공모|경진|해커톤|hackathon|challenge|makerthon|game jam|게임잼/i.test(heading))return null;
 const period=body.match(/(?:접수|신청|모집)\s*기간\s*([\s\S]{0,180})/);
 const dates=dateMatches(period?.[1]||'');
 if(dates.length<2||dates[1]<now||dates[0]>dates[1])return null;
 const prev=existing.find(x=>x.url===url);
 if(prev)return {...prev,title:heading,start:dates[0],deadline:dates[1]};
 const src=url.includes('pytorch.kr')?'PyTorchKR':url.includes('wevity.com')?'위비티':'TECA';
 const description=readSection(body,/(?:공모|대회|응모|개발)\s*주제\s*/);
 return {title:heading,organizer:readSection(body,/주최(?:·주관)?\s*/),category:categoryFor(heading),start:dates[0],deadline:dates[1],eligibility:readSection(body,/(?:참가|응모)\s*(?:자격|대상)\s*/),prize:readSection(body,/(?:상금|시상(?:\s*내역)?)\s*/),format:readSection(body,/진행\s*방식\s*/),description:description==='공고 확인'?'공고 원문에서 자세한 내용을 확인하세요.':description,url,source:src};
}

function collectLinks(raw,base,hrefs,match){
 for(const m of raw.matchAll(/<a\b[^>]*\bhref\s*=\s*["']([^"']+)["']/gi)){try{const u=new URL(decode(m[1]),base);if(match(u)){u.hash='';hrefs.add(u.href.replace(/\/$/,''));}}catch{}}
}
const norm=s=>String(s).toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');
const validDate=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&!isNaN(Date.parse(s))&&new Date(s+'T00:00:00Z').toISOString().slice(0,10)===s;
export function mergeContests(existing,found,verifiedAt=new Date().toISOString()){
 const result=existing.map(x=>({...x}));let saved=0;
 for(const item of found){
  if(!item||!item.title||!validDate(item.start)||!validDate(item.deadline)||item.start>item.deadline||!categories.includes(item.category))continue;
  try{if(new URL(item.url).protocol!=='https:')continue}catch{continue}
  const i=result.findIndex(c=>c.url===item.url||norm(c.title)===norm(item.title));
  const old=i<0?null:result[i], next={...item,id:old?.id||crypto.randomUUID(),verifiedAt};
  if(i<0)result.push(next);else result[i]=next;
  saved++;
 }
 return {contests:result,saved};
}
const sources=[
 {name:'TECA',indexes:()=>{const [,m]=kstDate().split('-').map(Number);return [m,m===12?1:m+1].map(month=>'https://teca-official.co.kr/monthly/hackathon-'+String(month).padStart(2,'0'));},match:u=>u.hostname==='teca-official.co.kr'&&/^\/hackathon\/[\w-]+\/?$/.test(u.pathname)},
 {name:'위비티',indexes:()=>['https://www.wevity.com/index.php?c=find&cidx=20&gbn=list&gp=1&gub=1&mode=ing&s=1'],match:u=>u.hostname==='www.wevity.com'&&u.searchParams.get('c')==='find'&&u.searchParams.get('gbn')==='view'&&u.searchParams.has('ix')},
 {name:'PyTorchKR',indexes:()=>['https://discuss.pytorch.kr/c/promotion/12'],match:u=>u.hostname==='discuss.pytorch.kr'&&/^\/t\/[\w%-]+\/\d+\/?$/.test(u.pathname)}
];
export async function crawlSnapshot(snapshot,fetchPage=fetchText){
 const found=[],reports=[];
 for(const source of sources){
  const hrefs=new Set();let errors=0,parsed=0;
  for(const base of source.indexes())try{collectLinks(await fetchPage(base),base,hrefs,source.match)}catch(e){errors++;console.warn(source.name+' 목록: '+e.message)}
  for(const url of [...hrefs].slice(0,12))try{const row=parseDetailHTML(await fetchPage(url),url,snapshot.contests);if(row){found.push(row);parsed++}}catch(e){errors++;console.warn(source.name+' 상세: '+e.message)}
  reports.push({source:source.name,discovered:hrefs.size,parsed,errors});
 }
 const now=new Date().toISOString(),{contests,saved}=mergeContests(snapshot.contests,found,now);
 const attempted=reports.reduce((s,r)=>s+r.errors,0);
 return {...snapshot,contests,updatedAt:saved?now:snapshot.updatedAt,lastAttempt:now,refreshReport:saved?saved+'건 확인 및 저장':attempted?'새 공고 확인 실패 또는 없음 (기존 정보 유지)':'신규 확인 공고 없음 (기존 정보 유지)',reports,today:kstDate()};
}
