import fs from 'node:fs';
const read=p=>fs.readFileSync(p,'utf8');
fs.mkdirSync('dist/server',{recursive:true});fs.mkdirSync('dist/.openai',{recursive:true});
let index=read('worker/index.js').replace("/*HTML*/'__HTML__'",()=>JSON.stringify(read('worker/ui.html'))).replace("/*CSS*/'__CSS__'",()=>JSON.stringify(read('worker/style.css'))).replace("/*JS*/'__JS__'",()=>JSON.stringify(read('worker/client.js')));
const data=read('worker/data.js').replaceAll('export ','');
const server=read('worker/server.js').replace(/^import[^\n]*\n/,'').replaceAll('export ','');
index=index.replace(/^import[^\n]*\n/,'');
fs.writeFileSync('dist/server/index.js',data+'\n'+server+'\n'+index);
fs.copyFileSync('.openai/hosting.json','dist/.openai/hosting.json');
