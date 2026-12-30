import {createServer} from 'node:http';
import {DatabaseSync} from 'node:sqlite';
import {mkdirSync,readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {listContests,crawl} from './worker/server.js';
import {kstDate} from './worker/data.js';
execFileSync(process.execPath,['build.mjs'],{stdio:'inherit'});
const {default:worker}=await import('./dist/server/index.js');
mkdirSync('data',{recursive:true});
const sqlite=new DatabaseSync(process.env.CODEON_DB||'data/codeon.sqlite');
sqlite.exec('PRAGMA journal_mode=WAL;');
const schema=readFileSync('drizzle/0000_contests.sql','utf8').replaceAll('CREATE TABLE ','CREATE TABLE IF NOT EXISTS ');
sqlite.exec(schema);
const wrap=(sql,p=[])=>({bind:(...args)=>wrap(sql,args),all:async()=>({results:sqlite.prepare(sql).all(...p)}),run:async()=>sqlite.prepare(sql).run(...p),_run:()=>sqlite.prepare(sql).run(...p)});
const DB={prepare:sql=>wrap(sql),batch:async statements=>{sqlite.exec('BEGIN');try{const result=statements.map(s=>s._run());sqlite.exec('COMMIT');return result}catch(e){sqlite.exec('ROLLBACK');throw e}}};
await listContests(DB);
const PORT=Number(process.env.PORT||3000),HOST=process.env.HOST||'127.0.0.1';
const server=createServer(async(req,res)=>{
 try{
  const chunks=[];for await(const chunk of req){chunks.push(chunk);if(chunks.reduce((n,c)=>n+c.length,0)>1000000){res.writeHead(413).end();return}}
  const body=Buffer.concat(chunks);const request=new Request('http://'+(req.headers.host||'localhost')+(req.url||'/'),{method:req.method,headers:req.headers,...(req.method==='GET'||req.method==='HEAD'?{}:{body})});
  // MCP write operations are local-only in the standalone runner.
  const response=await worker.fetch(request,{DB});
  res.writeHead(response.status,Object.fromEntries(response.headers.entries()));res.end(Buffer.from(await response.arrayBuffer()));
 }catch(e){console.error(e);res.writeHead(500,{'Content-Type':'text/plain'}).end('Server error');}
});
server.listen(PORT,HOST,()=>console.log('CODE:ON — http://'+HOST+':'+PORT+' | 매일 09:00 KST 갱신'));
let running=false;
async function daily(){
 if(running)return;
 const hour=Number(new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Seoul',hour:'2-digit',hourCycle:'h23'}).format(new Date()));
 const row=sqlite.prepare("SELECT value FROM metadata WHERE key='lastAttempt'").get();
 if(hour<9||row?.value&&kstDate(new Date(row.value))===kstDate())return;
 running=true;try{console.log('Daily crawler:',await crawl(DB))}catch(e){console.error('Crawler:',e.message)}finally{running=false}
}
if(process.env.DISABLE_AUTO_REFRESH!=='1'){setInterval(daily,60000);void daily()}
process.on('SIGINT',()=>server.close(()=>{sqlite.close();process.exit(0)}));
