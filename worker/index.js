import {listContests,crawl,mcp} from './server.js';
const html=/*HTML*/'__HTML__', css=/*CSS*/'__CSS__', js=/*JS*/'__JS__';
const favicon='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect x="3" y="3" width="58" height="58" rx="15" fill="#5144dc"/><path d="m23 22-12 10 12 10m18-20 12 10-12 10m-5-24-8 28" stroke="white" stroke-width="4" stroke-linecap="round" fill="none"/></svg>';
export default{async fetch(request,env){
 const url=new URL(request.url);const path=url.pathname;
 if(path==='/style.css')return new Response(css,{headers:{'Content-Type':'text/css; charset=utf-8'}});
 if(path==='/app.js')return new Response(js,{headers:{'Content-Type':'application/javascript; charset=utf-8'}});
 if(path==='/favicon.svg')return new Response(favicon,{headers:{'Content-Type':'image/svg+xml'}});
 if(path==='/mcp'&&request.method==='POST')return mcp(request,env.DB);
 try{
 if(path==='/api/contests'&&request.method==='GET')return Response.json(await listContests(env.DB),{headers:{'Cache-Control':'no-store'}});
 if(path==='/api/refresh'&&request.method==='POST'){const origin=request.headers.get('origin');if(origin&&origin!==url.origin)return new Response('Forbidden',{status:403});return Response.json(await crawl(env.DB));}
 if(path==='/')return new Response(html,{headers:{'Content-Type':'text/html; charset=utf-8','X-Content-Type-Options':'nosniff'}});
 }catch(e){console.error(e);return Response.json({error:'공고 정보 처리 실패'},{status:500})}
 return new Response('Not found',{status:404});
}};
