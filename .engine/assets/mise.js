const SUB=__SUB__, E=__ESSAYS__, ORDER=__ORDER__, EMPTY=__EMPTY__, FORM=__FORM__;
const reader=document.getElementById('reader'), phone=()=>matchMedia('(max-width:760px)').matches;
if(/[?&]me\b/.test(location.search)) localStorage.setItem('mise-me','1');
if(localStorage.getItem('mise-me')) document.body.classList.add('me');

let first=true;
function essay(no){
  const e=E[no], i=ORDER.indexOf(no), newer=ORDER[i-1], older=ORDER[i+1];
  reader.innerHTML=`<a class="x" href="#essays">close ✕</a><div class="inner${first?'':' fade'}">
  <p class="meta"><span class="n">${e.no}</span> · ${e.date} · ${e.min} min</p>
  <h1>${e.title}</h1>${e.summary?`<p class="dek">${e.summary}</p>`:''}
  <div class="body">${e.body.join('')}</div>
  <div class="end">${FORM}<p class="links">${older?`<a href="#${older}">← ${older}</a>`:''}${newer?`<a href="#${newer}">${newer} →</a>`:''}<a href="/">↼ wabberjocky.co</a></p>
  ${e.link?`<a class="out" href="${e.link}" target="_blank" rel="noopener">comment on substack ↗</a>`:`<span class="copy"><button class="copy" data-no="${e.no}">1. copy for substack</button> &nbsp; <a class="copy" href="${SUB}/publish/post?type=newsletter" target="_blank" rel="noopener">2. open a new substack post ↗</a></span>`}</div></div>`;
  reader.scrollTop=0;
  document.querySelectorAll('.list a').forEach(a=>a.classList.toggle('on',a.getAttribute('href')=='#'+no));
}
function view(v){document.body.dataset.v=v;document.querySelectorAll('.top nav a[data-v]').forEach(a=>a.classList.toggle('on',a.dataset.v==v))}
function route(){
  const h=decodeURIComponent(location.hash.slice(1));
  if(E[h]){essay(h);view('essays');document.body.classList.add('reading');return}
  document.body.classList.remove('reading');
  view('essays');
  reader.innerHTML=EMPTY;document.querySelectorAll('.list a').forEach(a=>a.classList.remove('on'));  // blank until an essay is opened
}
document.addEventListener('click',async ev=>{
  const b=ev.target.closest('button.copy'); if(!b) return;
  const h=E[b.dataset.no].copy, plain=h.replace(/<\/(p|h1|h3|h2|blockquote|li)>/g,'\n\n').replace(/<[^>]+>/g,'');
  try{await navigator.clipboard.write([new ClipboardItem({'text/html':new Blob([h],{type:'text/html'}),'text/plain':new Blob([plain],{type:'text/plain'})})]);
    b.textContent='copied. paste it into a new substack post.'}
  catch(_){b.textContent='copy didn\'t work here. try on your mac.'}
});
document.addEventListener('keydown',ev=>{if(ev.key=='Escape'&&E[location.hash.slice(1)]) location.hash='essays'});
addEventListener('hashchange',route); route(); first=false;

// going back to wabberjocky.co washes to black first
document.addEventListener('click',e=>{const a=e.target.closest('a[href="/"]');if(!a||e.metaKey||e.ctrlKey)return;
  e.preventDefault();document.querySelector('.wash').classList.add('on');setTimeout(()=>location.href='/',430)});
addEventListener('pageshow',()=>document.querySelector('.wash')?.classList.remove('on'));

// footer: the date and time in new york, 24-hour
const clockEl=document.querySelector('.clock');
function tick(){const p=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date()).map(x=>[x.type,x.value]));
  if(clockEl) clockEl.textContent=`${p.year}.${p.month}.${p.day} ${p.hour}:${p.minute}`}
tick();setInterval(tick,10000);
