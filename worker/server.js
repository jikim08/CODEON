import { initialContests, categories, kstDate } from './data.js';
const columns=['id','title','organizer','category','start','deadline','eligibility','prize','format','description','url','source','verifiedAt'];
const norm=s=>s.toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');
const sql='INSERT INTO contests ('+columns.join(',')+') VALUES ('+columns.map(()=>'?').join(',')+') ON CONFLICT(id) DO UPDATE SET '+columns.slice(1).map(c=>c+'=excluded.'+c).join(',');
const insert=(db,row)=>db.prepare(sql).bind(...columns.map(c=>row[c]));
export async function listContests(db){
 let {results:contests}=await db.prepare('SELECT * FROM contests').all();
 if(!contests.length){await db.batch(initialContests.map(row=>insert(db,row)));({results:contests}=await db.prepare('SELECT * FROM contests').all());}
 const {results:meta}=await db.prepare('SELECT * FROM metadata').all();
 const get=k=>meta.find(x=>x.key===k)?.value??null;
 return {contests,updatedAt:get('updatedAt')||initialContests[0].verifiedAt,lastAttempt:get('lastAttempt'),refreshReport:get('refreshReport'),today:kstDate()};
}
const meta=(db,key,value)=>db.prepare('INSERT INTO metadata(key,value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').bind(key,value);
export async function upsertContests(db,input){
 if(!Array.isArray(input)||input.length<1||input.length>100)throw Error('공고 1~100개를 입력하세요.');
 const {contests:existing}=await listContests(db);
 const parsed=[];const verifiedAt=new Date().toISOString();
 for(const row of input){
  for(const key of columns.slice(1,-1))if(typeof row?.[key]!=='string'||!row[key].trim()||row[key].length>1500)throw Error('필수 항목 확인: '+key);
  if(!categories.includes(row.category))throw Error('분류 오류');
  const valid=s=>/^\d{4}-\d{2}-\d{2}$/.test(s)&&!isNaN(Date.parse(s))&&new Date(s+'T00:00:00Z').toISOString().slice(0,10)===s;
  if(!valid(row.start)||!valid(row.deadline)||row.start>row.deadline)throw Error('접수 날짜 오류');
  const u=new URL(row.url);if(u.protocol!=='https:')throw Error('HTTPS 출처 필요');
  const duplicate=[...existing,...parsed].find(x=>x.url===row.url||norm(x.title)===norm(row.title));
  parsed.push(Object.fromEntries(columns.map(c=>[c,c==='id'?duplicate?.id||crypto.randomUUID():c==='verifiedAt'?verifiedAt:row[c]])));
 }
 await db.batch([...parsed.map(row=>insert(db,row)),meta(db,'updatedAt',verifiedAt),meta(db,'lastAttempt',verifiedAt),meta(db,'refreshReport',parsed.length+'건 확인 및 저장')]);return {saved:parsed.length,updatedAt:verifiedAt};
}
const fields=columns.slice(1,-1);
const tools=[
{name:'list_contests',description:'저장된 국내 개발 공모전과 마지막 갱신 정보를 확인합니다.',inputSchema:{type:'object',properties:{},additionalProperties:false}},
{name:'upsert_contests',description:'실제 출처에서 확인한 국내 개발 공모전 정보를 저장합니다. 기존 공고는 동일 URL 또는 제목을 사용. 시작일과 마감일은 YYYY-MM-DD. 확인되지 않은 공고를 넣지 마세요.',inputSchema:{type:'object',properties:{contests:{type:'array',items:{type:'object',properties:Object.fromEntries(fields.map(f=>[f,f==='category'?{type:'string',enum:categories}:{type:'string'}])),required:fields,additionalProperties:false}}},required:['contests'],additionalProperties:false}},
{name:'crawl_contests',description:'공개 해커톤 목록 페이지에서 현재/다음 달 개발 공고를 직접 수집하고 저장합니다.',inputSchema:{type:'object',properties:{},additionalProperties:false}}
];
export async function mcp(request,db){
 let msg;try{msg=await request.json()}catch{return Response.json({jsonrpc:'2.0',id:null,error:{code:-32700,message:'Parse error'}})}
 const {id,method,params}=msg;const result=r=>Response.json({jsonrpc:'2.0',id,result:r});
 if(method==='server/discover')return result({supportedVersions:['2026-07-28'],capabilities:{tools:{}}});
 if(method==='initialize')return result({protocolVersion:params?.protocolVersion||'2026-07-28',capabilities:{tools:{}},serverInfo:{name:'CODE:ON',version:'1.0.0'}});
 if(method==='notifications/initialized')return new Response(null,{status:204});
 if(method==='tools/list')return result({tools});
 if(method==='tools/call'){try {
 const value=params?.name==='list_contests'?await listContests(db):params?.name==='upsert_contests'?await upsertContests(db,params.arguments?.contests):params?.name==='crawl_contests'?await crawl(db):null;
 if(!value)throw Error('Unknown tool');return result({content:[{type:'text',text:JSON.stringify(value)}]});
 }catch(e){return result({isError:true,content:[{type:'text',text:e.message}]});}}
 return Response.json({jsonrpc:'2.0',id,error:{code:-32601,message:'Method not found'}});
}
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
async function parseDetail(url,existing){ return parseDetailHTML(await fetchText(url),url,existing); }
function collectLinks(raw,base,hrefs,match){
 for(const m of raw.matchAll(/<a\b[^>]*\bhref\s*=\s*["']([^"']+)["']/gi)){try{const u=new URL(decode(m[1]),base);if(match(u)){u.hash='';hrefs.add(u.href.replace(/\/$/,''));}}catch{}}
}
export async function crawl(db){
 const {contests:existing}=await listContests(db);
 const [,m]=kstDate().split('-').map(Number);const months=[m,m===12?1:m+1];const hrefs=new Set(),errors=[];
 // Avoid flooding a single source: only public index pages and a bounded set of details.
 for(const month of months){try{const base='https://teca-official.co.kr/monthly/hackathon-'+String(month).padStart(2,'0');collectLinks(await fetchText(base),base,hrefs,u=>u.hostname==='teca-official.co.kr'&&/^\/hackathon\/[\w-]+\/?$/.test(u.pathname));}catch(e){errors.push(e.message);}}
 try{const base='https://www.wevity.com/index.php?c=find&cidx=20&gbn=list&gp=1&gub=1&mode=ing&s=1';collectLinks(await fetchText(base),base,hrefs,u=>u.hostname==='www.wevity.com'&&u.searchParams.get('c')==='find'&&u.searchParams.get('gbn')==='view'&&u.searchParams.has('ix'));}catch(e){errors.push(e.message);}
 try{const base='https://discuss.pytorch.kr/c/promotion/12';collectLinks(await fetchText(base),base,hrefs,u=>u.hostname==='discuss.pytorch.kr'&&/^\/t\/[\w%-]+\/\d+\/?$/.test(u.pathname));}catch(e){errors.push(e.message);}
 const found=[];
 for(const url of [...hrefs].slice(0,25)){try{const item=await parseDetail(url,existing);if(item)found.push(item);}catch(e){errors.push(e.message);}}
 const time=new Date().toISOString();
 if(found.length){const result=await upsertContests(db,found);return {...result,discovered:hrefs.size,errors:errors.length};}
 const report=hrefs.size?'수집 가능한 접수 공고 없음 (기존 정보 유지)':'공고 목록 조회 실패 (기존 정보 유지)';
 await db.batch([meta(db,'lastAttempt',time),meta(db,'refreshReport',report)]);
 return {saved:0,discovered:hrefs.size,errors:errors.length,report};
}
