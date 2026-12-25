{
const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)],app=$('#app');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const strip=h=>{const d=new DOMParser().parseFromString(h,'text/html');return d.body.textContent};
const L={get(k,d){try{return JSON.parse(localStorage.getItem('hldp.'+k))??d}catch{return d}},set(k,v){try{localStorage.setItem('hldp.'+k,JSON.stringify(v))}catch{}}};
let C,col=null,saved=L.get('state',{}),pend=L.get('pend',{}),tick=0;

/* ---- saved progress: one small document per card, tick or problem ---- */
const busy={};
async function push(id){
  if(!col||busy[id])return;busy[id]=1;
  try{while(id in pend){const v=pend[id],j=JSON.stringify(v);await col.doc(id).set(v);if(JSON.stringify(pend[id])===j)delete pend[id];L.set('pend',pend)}note('')}
  catch{note('Saved on this device. Syncing later.')}
  busy[id]=0;
}
let nt;function note(t){clearTimeout(nt);$('#save').textContent=t;if(t)nt=setTimeout(()=>$('#save').textContent='',4000)}
function save(id,v){saved[id]=v;pend[id]=v;L.set('state',saved);L.set('pend',pend);push(id)}
async function sync(){} // progress stays in this browser
const typing=()=>/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName)&&document.activeElement.type!=='checkbox';
function refresh(){ // redraw only views that show progress, never under someone's typing
  const h=location.hash.slice(1)||'home';
  $$('[data-ck]').forEach(e=>e.checked=!!saved[e.dataset.ck]?.v);
  if(!typing()&&(h==='home'||h==='roadmap'||/^p-/.test(h))){const y=scrollY;draw();scrollTo(0,y)}
}
const prob=p=>({...p,...(saved['p_'+p.n]||{})});
const known=c=>saved[c.k]?.v==='know';
const sc=p=>p.score==null||p.score===''?null:+p.score;

/* ---- views ---- */
const boards=n=>C.boards.map((b,i)=>({...b,i})).filter(b=>b.n===n);
const boardHTML=b=>`<figure><button data-board="${b.i}" aria-label="Open board: ${esc(b.title)}"><img loading="lazy" src="${b.img}" alt=""></button><figcaption>${esc(b.title)} <span class="soft sm">${b.date}</span></figcaption></figure>`;
const pRow=p=>{const s=sc(p);return `<li><a href="#p-${p.n}"><b>${p.n}. ${p.name}</b><span class="r">${s==null?p.status:s+'/10'}</span><small>${p.level}. ${p.tests}</small><small class="r">${s==null?'':p.status}</small></a></li>`};
function next(ps){return ps.filter(p=>p.status==='Retry').sort((a,b)=>sc(a)-sc(b))[0]||ps.find(p=>p.status==='In progress')||ps.find(p=>p.status==='Not started')||ps[0]}
const mines=h=>(h.match(/class="qa mine"/g)||[]).length;let onlyMine=false;
const V={
home(){
  const ps=C.problems.map(prob),done=ps.filter(p=>sc(p)>=7).length,n=next(ps),s=sc(n),k=C.cards.filter(known).length;
  const all=C.groups.flatMap(g=>g.items),t=all.filter(i=>saved[i[0]]?.v).length,un=ps.filter(p=>sc(p)==null&&p.status==='In progress');
  return `<section class="band mint"><h1>${done} of 18 problems at 7 or higher</h1>
  <div class="chart"><div class="goal">7 = done</div>${ps.map(p=>{const v=sc(p);return `<a href="#p-${p.n}" class="${v==null?'none':''}" aria-label="${p.name}: ${v==null?p.status:v+' out of 10'}">${v??''}<i style="height:${v==null?6:v*10}%"></i></a>`}).join('')}</div>
  <div class="nums" aria-hidden="true">${ps.map(p=>`<span>${p.n}</span>`).join('')}</div></section>
  <section class="band"><div class="two"><div><h2>Next: ${n.name}</h2><p>${s==null?n.tests+'.':`Last score ${s}/10. ${n.weak?'Fix this first: '+esc(n.weak):'Redo it and aim for 7 or higher.'}`}</p>
  <div class="row"><a class="btn pri" href="#p-${n.n}">Open problem</a><a class="btn" href="#mock">Start a timed mock</a></div>
  ${un.length?`<h3>Mocks without a score</h3><p>You marked these in progress. Open one to add a score.</p><ul class="list">${un.map(p=>`<li><a href="#p-${p.n}"><b>${p.name}</b><span class="r">Add score</span></a></li>`).join('')}</ul>`:''}</div>
  <div><h2>Keep revising</h2><ul class="list">
  ${C.problems.some(p=>p.talk&&mines(p.talk))?'<li><a href="#asked"><b>Questions you asked</b><span class="r">With answers</span></a></li>':''}
  ${C.docs.some(d=>d.id==='guide')?'<li><a href="#s-guide-my-confusions-cleared"><b>Doubts cleared</b><span class="r">I thought / actually</span></a></li>':''}
  <li><a href="#cards"><b>Flashcards</b><span class="r">${k} of ${C.cards.length} known</span></a></li>
  <li><a href="#roadmap-concepts"><b>Concept checklist</b><span class="r">${t} of ${all.length} ticked</span></a></li>
  <li><a href="#mock-help"><b>What to say when stuck</b><span class="r">Phrases</span></a></li>
  <li><a href="#s-notes-estimation-numbers"><b>Estimation numbers</b><span class="r">Table</span></a></li>
  </ul></div></div></section>`},
cards(){
  const f=L.get('cf',{deck:'terms',only:false}),pool=C.cards.filter(c=>c.d===f.deck&&(!f.only||!known(c)));
  let i=L.get('ci',0);if(i>=pool.length)i=0;const c=pool[i],nk=C.cards.filter(x=>x.d===f.deck&&known(x)).length,tot=C.cards.filter(x=>x.d===f.deck).length;
  return `<section class="band"><div style="max-width:820px"><div class="row sp"><h1>Flashcards</h1><span class="soft">${nk} of ${tot} known</span></div>
  <div class="row" style="margin-top:16px"><button data-deck="terms" class="${f.deck==='terms'?'on':''}">Vocabulary</button><button data-deck="follow" class="${f.deck==='follow'?'on':''}">Follow-up questions</button><button id="only" aria-pressed="${f.only}" class="${f.only?'on':''}">Hide known</button></div>
  ${c?`<div class="card" id="card" aria-live="polite"><div class="big">${c.q}</div>${show?`<p>${c.a}</p>${c.w?`<p><b>${f.deck==='terms'?'Use it for':''}</b> ${c.w}</p>`:''}`:`<p>${c.d==='terms'?'Say what it means in one sentence, and when you would use it.':'Answer out loud, headline first. From the URL shortener round.'}</p>`}</div>
  <div class="row">${show?'<button id="again">Still learning</button><button id="know" class="pri">I know it</button>':'<button id="show" class="pri">Show answer</button>'}<button id="prev">Previous</button><button id="skip">Next</button><span class="soft">${i+1} of ${pool.length}${known(c)?', known':''}</span></div>`
  :`<div class="card"><div class="big">All ${tot} known</div><p>Turn off "Hide known" to go through them again.</p></div>`}
  <h2 style="margin-top:48px">All cards</h2><label class="f">Find a card<input id="cq" type="search" autocomplete="off"></label><ul class="list" id="cl" style="margin-top:16px">${C.cards.filter(x=>x.d===f.deck).map(x=>`<li style="padding:12px 0"><b>${x.q}</b>${known(x)?' <span class="soft sm">known</span>':''}<br>${x.a} <span class="soft">${x.w}</span></li>`).join('')}</ul></div></section>`},
roadmap(sub){
  const ps=C.problems.map(prob),tab=sub||'problems';
  const T=[['problems','Problems'],['concepts','Concepts'],['weeks','Weeks']];
  return `<section class="band"><h1>Roadmap</h1><div class="row" style="margin:16px auto 28px">${T.map(t=>`<a class="btn ${t[0]===tab?'pri':''}" href="#roadmap${t[0]==='problems'?'':'-'+t[0]}">${t[1]}</a>`).join('')}</div>
  ${tab==='problems'?['Easy','Medium','Hard'].map(l=>`<div><h2 style="margin-top:28px">${l}</h2><ul class="list">${ps.filter(p=>p.level===l).map(pRow).join('')}</ul></div>`).join('')+'<p class="soft" style="margin-top:20px">Done means a full mock at 7/10 or higher. Below 7, redo it within 7 days.</p>':''}
  ${tab==='concepts'?`<p style="margin-inline:auto">Tick one when you can explain it out loud in 2 minutes and name 2 trade-offs.</p><div class="boards">${C.groups.map(g=>`<div><h2>${g.name}</h2><ul>${g.items.map(i=>`<li class="ck"><label><input type="checkbox" data-ck="${i[0]}" ${saved[i[0]]?.v?'checked':''}><span>${i[1]}</span></label></li>`).join('')}</ul></div>`).join('')}</div>`:''}
  ${tab==='weeks'?`<div class="scroll"><table class="stack"><thead><tr><th>Week</th><th>Study</th><th>Mocks</th><th>Done when</th></tr></thead><tbody>${C.weeks.map(w=>`<tr><td>Week ${w[0]}</td><td>${w[1]}</td><td>${w[2]}</td><td>${w[3]}</td></tr>`).join('')}</tbody></table></div>`:''}</section>`},
p(n){
  const p=prob(C.problems[n-1]),b=boards(n);
  const head=id=>{const d=C.docs.find(d=>id.startsWith('s-'+d.id+'-'));const h=new DOMParser().parseFromString(d.html,'text/html').getElementById(id);return `<li><a href="#${id}"><b>${esc(h?.textContent)}</b><span class="r">${d.title}</span></a></li>`};
  return `<section class="band mint"><p><a href="#roadmap">Roadmap</a></p><h1>${p.name}</h1><p style="margin:14px auto 0">${p.level}. Tests: ${p.tests}.</p>${p.talk?`<p style="margin:16px auto 0"><a class="btn" style="color:var(--ink)" href="#p-${n}-talk">${C.talkTitle}</a></p>`:''}</section>
  <section class="band"><div class="two"><div><h2>${b.length?'Boards':'No board yet'}</h2>${b.length?`<div class="boards">${b.map(boardHTML).join('')}</div>`:'<p>You have not mocked this one. Start with the timer, then log your score here.</p>'}
  ${p.read?`<h2 style="margin-top:36px">Read</h2><ul class="list">${p.read.map(head).join('')}</ul>`:''}</div>
  <div><h2>Log a mock</h2><div style="display:grid;gap:14px"><label class="f">Status<select id="ps">${['Not started','In progress','Retry','Done'].map(s=>`<option ${s===p.status?'selected':''}>${s}</option>`).join('')}</select></label>
  <label class="f">Score out of 10<input id="pc" type="number" inputmode="decimal" min="0" max="10" step="0.5" value="${esc(p.score??'')}"></label>
  <label class="f">Weak spot to fix<textarea id="pw" rows="4">${esc(p.weak)}</textarea></label></div>
  <p class="soft sm" style="margin-top:12px">${p.when?esc(p.when)+'. ':''}Changes save in this browser only.</p><a class="btn pri" href="#mock" data-pick="${n}">Mock this problem</a></div></div></section>
  <section class="band" id="p-${n}-talk"><h2 class="hd">${C.talkTitle}</h2>${p.talk?`${mines(p.talk)?`<div class="row" style="margin-bottom:20px"><button data-mine="0" class="${onlyMine?'':'on'}">Everything</button><button data-mine="1" class="${onlyMine?'on':''}">Only my questions (${mines(p.talk)})</button></div>`:''}<div class="scroll links" id="tk">${[...p.talk.matchAll(/<h3 id="([^"]+)">(.*?)<\/h3>/g)].map(m=>`<a href="#${m[1]}">${m[2]}</a>`).join('')}</div><div class="doc talk ${onlyMine&&mines(p.talk)?'only':''}">${p.talk}</div>`:'<p>Nothing here yet. This problem has not been discussed.</p>'}</section>`},
asked(){
  const g=C.problems.filter(p=>p.talk&&mines(p.talk)).map(p=>[p.name,'#p-'+p.n,p.talk]),d=C.docs.find(d=>d.id==='guide');
  if(d)for(const s of d.html.split(/(?=<h2 )/))if(/^<h2 id="[^"]*caching-warm/.test(s))g.push(['Caching warm-up','#'+s.match(/id="([^"]+)/)[1],s]);
  return `<section class="band"><h1>Questions you asked</h1><p style="margin:14px auto 24px">${g.reduce((a,x)=>a+mines(x[2]),0)} questions and doubts from your mocks, with the clear answers. Tap one to open it.</p>${g.map(x=>`<h2 style="margin-top:44px"><a href="${x[1]}">${x[0]}</a></h2><div class="talk ask">${[...new DOMParser().parseFromString(x[2],'text/html').querySelectorAll('.mine')].map(e=>{const h=e.querySelector('h4'),t=h.innerHTML;h.remove();e.querySelector('.who')?.remove();return `<details><summary>${t}</summary>${e.innerHTML}</details>`}).join('')}</div>`).join('')}</section>`},
mock(){
  const pick=L.get('pick',next(C.problems.map(prob)).n);
  return `<section class="band mint"><div class="row sp"><h1>45-minute mock</h1><label class="f" style="flex:0 1 320px">Problem<select id="mp" style="color:var(--ink)">${C.problems.map(p=>`<option value="${p.n}" ${p.n===+pick?'selected':''}>${p.name}</option>`).join('')}</select></label></div>
  <div class="clock" id="clock" style="margin-top:24px"></div><div class="steps" id="steps">${STEPS.map((s,i)=>`<button data-step="${i}" style="flex:${s[1]}" aria-label="Go to ${s[0]}, ${s[1]} minutes">${s[1]}</button>`).join('')}</div>
  <h2 id="sn"></h2><p id="sy" style="font-size:18px;margin-inline:auto"></p><p id="sd" style="margin-inline:auto"></p>
  <div class="row" style="color:var(--ink)"><button id="go" class="pri"></button><button id="ns">Next step</button><button id="rs">Reset</button></div></section>
  <section class="band"><div class="two"><div id="mock-help"><h2>What to say</h2><ul style="padding-left:20px">${C.phrases.map(x=>`<li style="margin-bottom:8px">${x}</li>`).join('')}</ul></div>
  <div><h2>Quick estimate</h2><div style="display:grid;gap:12px"><label class="f">Daily active users (millions)<input id="ed" type="number" inputmode="decimal" min="0"></label><label class="f">Actions per user per day<input id="ea" type="number" inputmode="decimal" min="0"></label><label class="f">Bytes stored per action<input id="eb" type="number" inputmode="decimal" min="0"></label></div>
  <table style="margin-top:14px"><tbody id="eo"></tbody></table><p class="soft sm" style="margin-top:8px">Uses 100,000 seconds a day, peak at 3x average, and 3 replicas.</p></div></div></section>
  <section class="band"><h2>NFRs: ask these every time</h2><div class="scroll"><table class="stack"><thead><tr><th>NFR</th><th>Ask</th><th>Typical answer</th></tr></thead><tbody>${C.nfr.map(r=>`<tr>${r.map(c=>`<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
  <h2 style="margin-top:40px">Practise by voice</h2><p style="margin-inline:auto">Copy this into a normal Claude chat with voice mode on. It already names the problem you picked above.</p><pre id="pr"></pre><button id="cp">Copy prompt</button></section>`},
library(){return `<section class="band"><h1>Library</h1><label class="f" style="margin:20px auto 24px">Search everything<input id="lq" type="search" autocomplete="off" value="${esc(L.get('lq',''))}"></label><div id="lr"></div></section>`},
doc(id){const d=C.docs.find(d=>d.id===id)||C.docs[0];
  return `<section class="band"><p><a href="#library">Library</a></p><h1>${d.title}</h1><div class="scroll links" style="margin-top:20px">${d.toc.map(t=>`<a href="#${t[0]}">${t[1]}</a>`).join('')}</div><div class="doc">${d.html}</div></section>`}
};
const STEPS=[['Requirements',7,'Let me confirm scope first.','3 to 4 functional requirements and what is out of scope. Then scale, latency, availability vs consistency and durability, each with a number.'],['Estimates',4,'Let me size this quickly.','Users, average and peak QPS, storage per year, read to write ratio.'],['API and data model',5,'Here are the main APIs.','2 to 4 endpoints, the key tables, and the database choice with one reason.'],['High-level design',13,'Let me draw the happy path.','Client, load balancer, services, cache, database, queue. Walk one request end to end.'],['Deep dive and failures',14,'Now let me stress this.','Bottleneck, scaling, what happens when each part fails, trade-offs.'],['Wrap up',2,'To summarise...','Three sentences, then what you would add with more time.']];
const starts=STEPS.map((_,i)=>STEPS.slice(0,i).reduce((a,s)=>a+s[1]*60,0)),TOTAL=2700;

/* ---- behaviour ---- */
let show=false;
const T=()=>L.get('timer',{at:0,run:null}),el=()=>{const t=T();return Math.min(TOTAL,t.at+(t.run?(Date.now()-t.run)/1000:0))};
function paint(){
  if(!$('#clock'))return clearInterval(tick);
  const e=el(),i=Math.max(0,starts.findLastIndex(s=>e>=s)),left=Math.ceil(TOTAL-e),f=s=>String(s/60|0).padStart(2,'0')+':'+String(s%60).padStart(2,'0');
  $('#clock').textContent=f(left);$$('[data-step]').forEach((b,j)=>b.classList.toggle('on',j<=i));
  const sl=Math.ceil(starts[i]+STEPS[i][1]*60-e);
  $('#sn').textContent=left?`${STEPS[i][0]}, ${f(sl)} left`:'Time is up';$('#sy').textContent=left?`"${STEPS[i][2]}"`:'Score yourself and log it on the problem page.';$('#sd').textContent=left?STEPS[i][3]:'';
  $('#go').textContent=T().run&&left?'Pause':e&&left?'Resume':'Start';
}
const jump=s=>{L.set('timer',{at:s,run:T().run?Date.now():null});paint()};
function est(){
  const v=['ed','ea','eb'].map(i=>+$('#'+i).value||0),r=v[0]*1e6*v[1],q=r/1e5,by=r*v[2]*365*3;
  const n=x=>x>=1e6?+(x/1e6).toPrecision(3)+'M':x>=1e4?+(x/1e3).toPrecision(3)+'k':+x.toPrecision(3)+'',b=x=>{const u=['B','KB','MB','GB','TB','PB','EB'];let i=0;while(x>=1000&&i<6){x/=1000;i++}return +x.toPrecision(3)+' '+u[i]};
  $('#eo').innerHTML=[['Requests a day',n(r)],['Average QPS',n(q)],['Peak QPS',n(q*3)],['Storage a year',b(by)]].map(x=>`<tr><td>${x[0]}</td><td style="text-align:right;font-weight:700">${x[1]}</td></tr>`).join('');
  L.set('est',['ed','ea','eb'].map(i=>$('#'+i).value));
}
const secs=(n,w,to)=>{const h=n.querySelector('h3');for(const q of n.querySelectorAll('.qa'))idx.push({t:q.querySelector('h4').textContent,x:[...q.children].filter(e=>!e.matches('h4,.who')).map(e=>e.textContent).join(' '),h:'#'+(q.querySelector('h4').id||h?.id||to?.slice(1)),w});const c=n.cloneNode(true);c.querySelectorAll('.qa').forEach(e=>e.remove());c.querySelectorAll('td,th,li,h3').forEach(e=>e.append(' '));if(c.textContent.trim())idx.push({t:h?h.textContent:'Summary',x:c.textContent,h:h?'#'+h.id:to,w})};
let idx;function index(){
  if(idx)return idx;idx=C.cards.map(c=>({t:strip(c.q),x:strip(c.a+' '+c.w),h:'#cards',w:'Card'}));
  C.boards.forEach(b=>idx.push({t:C.problems[b.n-1].name+': '+b.title,x:'',h:'#p-'+b.n,w:'Board'}));
  for(const d of C.docs){const D=new DOMParser().parseFromString(d.html,'text/html');let cur=null;for(const n of D.body.children){if(n.matches('section.t')){secs(n,d.title,cur?.h);continue}if(/^H[23]$/.test(n.tagName)){cur={t:n.textContent,x:'',h:'#'+n.id,w:d.title};idx.push(cur)}else if(cur)cur.x+=' '+[...n.querySelectorAll('td,th,li')].reduce((s,c)=>(c.append(' '),s),'')+n.textContent}}
  for(const p of C.problems)if(p.talk)new DOMParser().parseFromString(p.talk,'text/html').querySelectorAll('section.t').forEach(n=>secs(n,strip(p.name),'#p-'+p.n));
  return idx}
function find(){
  const q=$('#lq').value.trim().toLowerCase();L.set('lq',$('#lq').value);
  if(q.length<2){$('#lr').innerHTML=`<ul class="list">${C.docs.map(d=>`<li><a href="#doc-${d.id}"><b>${d.title}</b><span class="r">${d.toc.length} sections</span><small>${d.about}</small></a></li>`).join('')}</ul><h2 style="margin-top:48px">All ${C.boards.length} boards</h2><div class="boards">${C.boards.map((b,i)=>boardHTML({...b,i,title:C.problems[b.n-1].name+': '+b.title})).join('')}</div>`;return}
  const ws=q.split(/\s+/),hit=index().filter(r=>{const s=(r.t+' '+r.x).toLowerCase();return ws.every(w=>s.includes(w))}).sort((a,b)=>b.t.toLowerCase().includes(q)-a.t.toLowerCase().includes(q));
  const snip=r=>{const s=r.x.replace(/\s+/g,' ').trim(),i=Math.max(0,s.toLowerCase().indexOf(ws[0])),a=Math.max(0,i-50),p=s.slice(a,a+170),j=p.toLowerCase().indexOf(ws[0]);return (a?'...':'')+(j<0?esc(p):esc(p.slice(0,j))+'<mark>'+esc(p.slice(j,j+ws[0].length))+'</mark>'+esc(p.slice(j+ws[0].length)))};
  $('#lr').innerHTML=hit.length?`<p>${hit.length} ${hit.length===1?'result':'results'}</p><ul class="list">${hit.slice(0,60).map(r=>`<li><a href="${r.h}" ${r.w==='Card'?`data-card="${esc(r.t)}"`:''}><b>${esc(r.t)}</b><span class="r">${r.w}</span><small>${snip(r)}</small></a></li>`).join('')}</ul>`:'<p>Nothing matches. Try a shorter word, such as "lease" or "cache".</p>';
}
function draw(){
  const h=location.hash.slice(1)||'home';let m,tab,anchor;
  if(m=h.match(/^p-(\d+)(-.+)?$/)){tab='roadmap';const n=Math.min(18,Math.max(1,+m[1]));if(!m[2]||app.dataset.p!=n||!$('.talk'))app.innerHTML=V.p(n);if(m[2])anchor=h}
  else if(h==='asked'){tab='library';app.innerHTML=V.asked()}
  else if(m=h.match(/^doc-(\w+)$/)){tab='library';app.innerHTML=V.doc(m[1])}
  else if(m=h.match(/^s-([a-z]+)-/)){tab='library';if(app.dataset.doc!==m[1]||!$('.doc'))app.innerHTML=V.doc(m[1]);anchor=h}
  else if(m=h.match(/^roadmap-(\w+)$/)){tab='roadmap';app.innerHTML=V.roadmap(m[1])}
  else if(h==='mock-help'){tab='mock';app.innerHTML=V.mock();anchor=h}
  else{tab=['home','cards','roadmap','mock','library'].includes(h)?h:'home';app.innerHTML=V[tab]()}
  app.dataset.p=(h.match(/^p-(\d+)/)||[])[1]||'';app.dataset.doc=(h.match(/^(?:doc|s)-([a-z]+)/)||[])[1]||'';
  $$('nav a').forEach(a=>a.hash==='#'+tab?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current'));
  $$('.stack td').forEach(c=>c.dataset.l=c.closest('table').rows[0].cells[c.cellIndex]?.textContent||'');
  $$('.doc [data-ck]').forEach(e=>e.checked=!!saved[e.dataset.ck]?.v);
  $$('.doc a[href^="http"]').forEach(a=>{a.target='_blank';a.rel='noopener'});
  if(tab==='library'&&$('#lr'))find();
  if($('#clock')){const s=L.get('est',['10','10','1000']);['ed','ea','eb'].forEach((i,j)=>$('#'+i).value=s[j]);est();prompt();paint();clearInterval(tick);tick=setInterval(paint,500)}
  return anchor;
}
function prompt(){const p=C.problems[$('#mp').value-1];$('#pr').textContent=C.prompt.replace('[topic]',strip(p.name))}
function route(){show=false;const a=draw();if(a)document.getElementById(a)?.scrollIntoView();else scrollTo(0,0)}
function move(d){const f=L.get('cf',{deck:'terms',only:false}),n=C.cards.filter(c=>c.d===f.deck&&(!f.only||!known(c))).length;let i=L.get('ci',0);if(i>=n)i=0;L.set('ci',n?(i+d+n)%n:0);show=false;const y=scrollY;draw();scrollTo(0,y)}
function mark(v){const f=L.get('cf',{deck:'terms',only:false}),pool=C.cards.filter(c=>c.d===f.deck&&(!f.only||!known(c)));let i=L.get('ci',0);if(i>=pool.length)i=0;save(pool[i].k,{v});if(f.only&&v==='know'){L.set('ci',i);move(0)}else move(1)}
let zoom=1;const Z=()=>{const i=$('#bimg');i.style.width=Math.round($('#box').clientWidth*zoom)+'px'};
function open(b){const x=$('#box');$('#bimg').src=b.img;$('#bimg').alt=b.title;$('#bt').textContent=b.title;x.showModal();zoom=innerWidth<700?2.4:1;Z()}
app.addEventListener('click',e=>{
  const t=e.target.closest('button,a,#card');if(!t)return;const f=L.get('cf',{deck:'terms',only:false}),re=()=>{const y=scrollY;draw();scrollTo(0,y)};
  if(t.dataset.mine){onlyMine=t.dataset.mine==='1';$$('[data-mine]').forEach(b=>b.classList.toggle('on',b===t));$('.talk').classList.toggle('only',onlyMine)}
  else if(t.dataset.board)open(C.boards[t.dataset.board]);
  else if(t.dataset.deck){L.set('cf',{...f,deck:t.dataset.deck});L.set('ci',0);show=false;re()}
  else if(t.dataset.step)jump(starts[t.dataset.step]);
  else if(t.dataset.pick){L.set('pick',+t.dataset.pick)}
  else if(t.dataset.card){const c=C.cards.find(c=>strip(c.q)===t.dataset.card);L.set('cf',{deck:c.d,only:false});L.set('ci',C.cards.filter(x=>x.d===c.d).indexOf(c))}
  else switch(t.id){
    case'only':L.set('cf',{...f,only:!f.only});L.set('ci',0);show=false;re();break;
    case'card':case'show':show=!show;re();$('#know')?.focus({preventScroll:true});break;
    case'skip':move(1);break;case'prev':move(-1);break;case'know':mark('know');break;case'again':mark('again');break;
    case'go':{const r=T();L.set('timer',r.run&&el()<TOTAL?{at:el(),run:null}:{at:el()>=TOTAL?0:r.at,run:Date.now()});paint();break}
    case'ns':{const n=starts.find(s=>s>el());jump(n??TOTAL);break}
    case'rs':L.set('timer',{at:0,run:null});paint();break;
    case'cp':navigator.clipboard.writeText($('#pr').textContent).then(()=>note('Prompt copied'),()=>{getSelection().selectAllChildren($('#pr'));note('Selected. Copy it from the menu.')});
  }});
app.addEventListener('change',e=>{const t=e.target;
  if(t.dataset.ck)save(t.dataset.ck,{v:t.checked});
  if(t.id==='mp'){L.set('pick',+t.value);prompt()}
  if(/^p[swc]$/.test(t.id)){const n=parseInt(location.hash.slice(3)),pc=$('#pc');let s=pc.value===''?null:Math.min(10,Math.max(0,+pc.value));if(s!=null)pc.value=s;
    if(t.id==='pc'&&s!=null)$('#ps').value=s>=7?'Done':'Retry';
    save('p_'+n,{status:$('#ps').value,score:s,weak:$('#pw').value,when:'You updated this '+new Date().toLocaleDateString(undefined,{month:'short',day:'numeric'})});note('Saved')}});
app.addEventListener('input',e=>{const t=e.target;if(t.id==='lq')find();if(/^e[dab]$/.test(t.id))est();if(t.id==='cq'){const q=t.value.toLowerCase();$$('#cl li').forEach(l=>l.hidden=!l.textContent.toLowerCase().includes(q))}});
addEventListener('keydown',e=>{if(!$('#card')||typing()||e.target.closest?.('button,a'))return;if(e.key===' '){e.preventDefault();show=!show;draw()}if(e.key==='ArrowRight')move(1);if(e.key==='ArrowLeft')move(-1)});
$('#bx').onclick=()=>$('#box').close();$('#bi').onclick=()=>{zoom=Math.min(6,zoom*1.4);Z()};$('#bo').onclick=()=>{zoom=Math.max(.5,zoom/1.4);Z()};
fetch('content.json?v=2').then(r=>{if(!r.ok)throw 0;return r.json()}).then(c=>{C=c;route();addEventListener('hashchange',route);sync().catch(()=>{})}).catch(()=>{app.innerHTML='<div class="band"><h1>HLD interview prep</h1><p>Your notes did not load. Check your connection and open the page again.</p></div>'});
}
