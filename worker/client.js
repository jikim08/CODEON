const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const icon=n=>'<svg aria-hidden="true"><use href="#'+n+'"/></svg>';
const escape=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const cats={'전체':'layers','AI·데이터':'brain','SW·개발':'code','해커톤':'bolt','게임':'game','보안':'shield','창업·아이디어':'bulb'};
const css={'AI·데이터':'ai','SW·개발':'dev','해커톤':'hack','게임':'game','보안':'security','창업·아이디어':'idea'};
let rows=[],today=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date()),category='전체',status='open',view='all',selected=null,lastFocus=null;
let saved=new Set();try{saved=new Set(JSON.parse(localStorage.getItem('codeon-saved')||'[]'))}catch{}
const diff=d=>Math.round((Date.parse(d+'T00:00:00Z')-Date.parse(today+'T00:00:00Z'))/86400000);
const isOpen=c=>c.start<=today&&c.deadline>=today;
const isSoon=c=>isOpen(c)&&diff(c.deadline)<=7;
const showStatus=c=>c.deadline<today?'마감':c.start>today?'접수 예정':diff(c.deadline)===0?'D-DAY':'D-'+diff(c.deadline);
const dayLabel=c=>'<span class="dday '+(isSoon(c)?'urgent':'')+'">'+showStatus(c)+'</span>';
const tag=c=>'<span class="tag '+(css[c.category]||'dev')+'">'+escape(c.category)+'</span>';
const marked=c=>saved.has(c.id);
const datefmt=d=>d.replaceAll('-','.');
function toast(msg){const t=$('#toast');t.textContent=msg;t.hidden=false;clearTimeout(toast.timer);toast.timer=setTimeout(()=>t.hidden=true,3000)}
function bookmark(id){if(saved.has(id)){saved.delete(id);toast('관심 공모전에서 삭제했습니다.')}else{saved.add(id);toast('관심 공모전에 저장했습니다.')}try{localStorage.setItem('codeon-saved',JSON.stringify([...saved]))}catch{}render();if(selected?.id===id)openDetail(selected,false)}
function render(){
 $('#open-count').textContent=rows.filter(isOpen).length;$('#soon-count').textContent=rows.filter(isSoon).length;$('#total-count').textContent=rows.length;$('#nav-count').textContent=saved.size||'';
 $('#categories').innerHTML=Object.entries(cats).map(([k,i])=>'<button class="cat '+(k===category?'selected':'')+'" data-category="'+escape(k)+'">'+icon(i)+escape(k)+'<b>'+rows.filter(c=>(status==='all'||status==='closed'&&c.deadline<today||status==='planned'&&c.start>today||status==='soon'&&isSoon(c)||status==='open'&&isOpen(c))&&(k==='전체'||c.category===k)).length+'</b></button>').join('');
 $('#mobilecategories').innerHTML=Object.keys(cats).map(k=>'<button class="'+(k===category?'selected':'')+'" data-category="'+escape(k)+'">'+escape(k)+'</button>').join('')+'<button data-status="all">전체 상태</button><button data-status="open">접수 중</button>';
 $$('[data-category]').forEach(b=>b.onclick=()=>{category=b.dataset.category;render()});
 $$('#mobilecategories [data-status]').forEach(b=>b.onclick=()=>setStatus(b.dataset.status));
 const query=$('#searchinput').value.toLowerCase().trim();
 const terms=query.split(/\s+/).filter(Boolean);
 const list=rows.filter(c=>(view!=='saved'||saved.has(c.id))&&(category==='전체'||c.category===category)&&(status==='all'||status==='closed'&&c.deadline<today||status==='planned'&&c.start>today||status==='soon'&&isSoon(c)||status==='open'&&isOpen(c))&&terms.every(t=>[c.title,c.organizer,c.description,c.category,c.eligibility].join(' ').toLowerCase().includes(t))&&(!$('#student').checked||/대학|학생|누구나|일반인|개인전|성인|거주자/.test(c.eligibility))&&(!$('#online').checked||/온라인/.test(c.format)));
 const sort=$('#sort').value;list.sort((a,b)=>sort==='newest'?b.start.localeCompare(a.start):sort==='title'?a.title.localeCompare(b.title,'ko'):a.deadline.localeCompare(b.deadline));
 $('#result-title').textContent=view==='saved'?'관심 공모전':({open:'접수 중인 공모전',soon:'마감 임박 공모전',all:'전체 공모전',planned:'접수 예정 공모전',closed:'마감된 공모전'})[status];
 $('#result-count').textContent=list.length+'건';
 $('#clearsearch').hidden=!query;
 $('#cards').innerHTML=list.length?list.map(c=>'<article tabindex="0" role="button" aria-label="'+escape(c.title)+' 상세 정보" class="contest" data-id="'+escape(c.id)+'"><div class="cardtop">'+tag(c)+dayLabel(c)+'<button class="bookmark '+(marked(c)?'marked':'')+'" data-bookmark="'+escape(c.id)+'" aria-label="관심 공모전 '+(marked(c)?'삭제':'저장')+'">'+icon('bookmark')+'</button></div><h3>'+escape(c.title)+'</h3><p class="org">'+escape(c.organizer)+'</p><div class="carddetails"><div class="cardline">'+icon('trophy')+'<span class="award">'+escape(c.prize)+'</span></div><div class="cardline">'+icon('user')+'<span>'+escape(c.eligibility)+'</span></div><div class="cardline">'+icon('pin')+'<span>'+escape(c.format)+'</span></div></div><div class="cardbottom"><strong>마감 <span class="deadline">'+datefmt(c.deadline)+'</span></strong><span class="source">'+escape(c.source)+'</span></div></article>').join(''):'<div class="empty">'+icon('search')+'<h3>조건에 맞는 공모전이 없습니다.</h3>다른 분야나 검색어로 확인해 보세요.</div>';
 $$('.contest').forEach(el=>{el.onclick=()=>openDetail(rows.find(c=>c.id===el.dataset.id));el.onkeydown=e=>{if(e.target===el&&(e.key==='Enter'||e.key===' ')){e.preventDefault();el.click()}}});$$('[data-bookmark]').forEach(el=>el.onclick=e=>{e.stopPropagation();bookmark(el.dataset.bookmark)});
}
function setStatus(s){status=s;$$('input[name=status]').forEach(i=>i.checked=i.value===s);render()}
function openDetail(c,focus=true){if(!c)return;if(focus)lastFocus=document.activeElement;selected=c;$('#detail').innerHTML='<div class="cardtop">'+tag(c)+dayLabel(c)+'<button class="bookmark '+(marked(c)?'marked':'')+'" id="detail-save" aria-label="관심 공모전">'+icon('bookmark')+'</button></div><h2>'+escape(c.title)+'</h2><p class="org">'+escape(c.organizer)+'</p><dl><dt>접수 기간</dt><dd>'+datefmt(c.start)+' ~ '+datefmt(c.deadline)+'</dd><dt>참가 대상</dt><dd>'+escape(c.eligibility)+'</dd><dt>시상 내역</dt><dd>'+escape(c.prize)+'</dd><dt>진행 방식</dt><dd>'+escape(c.format)+'</dd><dt>정보 출처</dt><dd>'+escape(c.source)+'</dd></dl><h3>공모 개요</h3><p>'+escape(c.description)+'</p><a class="source-link" href="'+escape(c.url)+'" target="_blank" rel="noopener noreferrer">공고 원문 보기</a><p class="popupnote">마지막 확인: '+new Date(c.verifiedAt).toLocaleDateString('ko-KR',{timeZone:'Asia/Seoul'})+' · 원문에서 상세 일정 및 자격을 확인해 주세요.</p>';$('#detail-save').onclick=()=>bookmark(c.id);$('#overlay').hidden=false;document.body.style.overflow='hidden';if(focus)$('#close').focus()}
function close(){selected=null;$('#overlay').hidden=true;document.body.style.overflow='';lastFocus?.focus()}
$('#close').onclick=close;$('#overlay').onclick=e=>{if(e.target===$('#overlay'))close()};document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('#overlay').hidden)close()});
$$('[data-view]').forEach(b=>b.onclick=()=>{view=b.dataset.view;$$('.nav').forEach(el=>el.classList.toggle('active',el.dataset.view===view));category='전체';setStatus(view==='saved'?'all':'open')});
$$('.metrics [data-status]').forEach(b=>b.onclick=()=>{view='all';$$('.nav').forEach(el=>el.classList.toggle('active',el.dataset.view==='all'));setStatus(b.dataset.status)});
$$('input[name=status]').forEach(el=>el.onchange=()=>setStatus(el.value));$('#student').onchange=render;$('#online').onchange=render;$('#searchinput').oninput=render;$('#sort').onchange=render;$('#clearsearch').onclick=()=>{$('#searchinput').value='';render();$('#searchinput').focus()};$('#reset').onclick=()=>{category='전체';$('#student').checked=$('#online').checked=false;$('#searchinput').value='';setStatus(view==='saved'?'all':'open')};
async function load(){try{const r=await fetch('/api/contests',{cache:'no-store'});if(!r.ok)throw Error();const d=await r.json();rows=d.contests;today=d.today;$('#sync-label').textContent='최근 갱신 '+new Date(d.updatedAt).toLocaleString('ko-KR',{timeZone:'Asia/Seoul',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit'});$('#sync-label').title=d.refreshReport||'공개 공고 출처에서 확인한 정보';render()}catch{$('#sync-label').textContent='공고 조회 실패';$('#cards').innerHTML='<div class="empty"><h3>공고를 불러오지 못했습니다.</h3>잠시 후 새로고침해 주세요.</div>'}}
$('#refresh').onclick=async()=>{const b=$('#refresh');b.disabled=true;b.innerHTML=icon('refreshicon')+'수집 중';try{const r=await fetch('/api/refresh',{method:'POST'});const d=await r.json();if(!r.ok)throw Error();toast(d.saved?d.saved+'건을 확인했습니다.':d.report||'새 공고가 없습니다.');await load()}catch{toast('갱신에 실패했습니다. 기존 정보는 유지됩니다.')}finally{b.disabled=false;b.innerHTML=icon('refreshicon')+' 정보 갱신'}};
load();
