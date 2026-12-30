import {cpSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs';
const root=new URL('../',import.meta.url);
mkdirSync(new URL('dist/',root),{recursive:true});
cpSync(new URL('web/',root),new URL('dist/',root),{recursive:true});
const data=JSON.parse(readFileSync(new URL('data/contests.json',root),'utf8'));
if(!Array.isArray(data.contests)||!data.contests.length)throw Error('공고 데이터가 비어 있습니다.');
writeFileSync(new URL('dist/contests.json',root),JSON.stringify(data,null,2)+'\n');
writeFileSync(new URL('dist/.nojekyll',root),'');
console.log('Pages build: '+data.contests.length+' contests');
