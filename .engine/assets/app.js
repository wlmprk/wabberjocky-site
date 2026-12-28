const P=__PHOTOS__, META=__META__, NOTES=__NOTES__;
const left=document.querySelector('.left'), view=document.querySelector('.view'), vimg=view.querySelector('img'), vcap=view.querySelector('.vcap'),
      note=document.querySelector('.note'), detail=document.getElementById('detail');
const thumbs={}; document.querySelectorAll('.pics img').forEach(im=>thumbs[im.dataset.photo]=im);
const GUEST=[["ana","brooklyn","the wall of photos is the best part. more of the pigeon man please."],
             ["sam","lisbon","found this through are.na. the research library is a rabbit hole."],
             ["j.","new haven","signing because the guestbook asked nicely."]];
let lastThumb=null;
function cap(f){const m=META[f]||{};return m.cap||''}
function setActive(k){document.querySelectorAll('.text [data-note]').forEach(a=>a.classList.toggle('on',a.dataset.note==k))}
function setView(v){document.body.dataset.v=v;document.querySelectorAll('.top nav a').forEach(a=>a.classList.toggle('on',a.dataset.v==v));
  document.querySelector('.text').scrollTop=0}

function showPhoto(f){
  const i=P.indexOf(f), th=thumbs[f]; vimg.src='photos/'+f;
  if(th && !view.classList.contains('open')){
    th.scrollIntoView({block:'nearest'});
    const L=left.getBoundingClientRect(), r=th.getBoundingClientRect();
    view.style.transition='none';
    view.style.setProperty('--t',Math.max(0,r.top-L.top)+'px');view.style.setProperty('--l',(r.left-L.left)+'px');
    view.style.setProperty('--r',(L.right-r.right)+'px');view.style.setProperty('--b',Math.max(0,L.bottom-r.bottom)+'px');
    void view.offsetWidth; view.style.transition='';
  }
  note.classList.remove('open'); setActive(null);
  view.classList.add('open'); left.classList.add('dim'); document.body.classList.add('photo');
  const m=META[f]||{};
  detail.innerHTML=`<p class="mute">${String(i+1).padStart(2,'0')} / ${P.length}${m.date?' &nbsp;·&nbsp; '+m.date:''}</p>${cap(f)?`<p class="cap">${cap(f)}</p>`:'<div class="gap"></div>'}
  <p class="nav"><a href="#photo/${P[(i-1+P.length)%P.length]}">← prev</a><a href="#photo/${P[(i+1)%P.length]}">next →</a><a href="#">back to the wall</a></p>`;
  detail.classList.remove('fade');void detail.offsetWidth;detail.classList.add('fade');
  vcap.innerHTML=detail.innerHTML;
}
function hidePhoto(){view.classList.remove('open');left.classList.remove('dim');document.body.classList.remove('photo')}

function showNote(k){
  hidePhoto(); const n=NOTES[k]; if(!n) return;
  let h=`<a class="x" href="#">close ✕</a><div class="inner"><p class="lead">${n.lead}</p>`;
  if(n.date) h+=`<p class="mute" style="margin:-16px 0 24px">${n.date}</p>`;
  if(n.video) h+='<div class="vid">▶ film plays here</div>';
  if(n.body) h+=n.body.map(p=>`<p class="b">${p}</p>`).join('')+'<div class="gap"></div>';
  if(n.rows) h+='<div class="rows">'+n.rows.map(r=>`<span class="l">${r[0]}</span><span>${r[1]}</span>`).join('')+'</div>';
  if(n.list) h+='<div class="gap"></div><p class="h">pieces</p><ul class="plain">'+Object.keys(NOTES).filter(x=>x[0]=='w').map(x=>`<li><span class="mute">${NOTES[x].date}</span>&nbsp;&nbsp;<a data-note="${x}">${NOTES[x].lead.replace(/\.$/,'')}</a></li>`).join('')+'</ul>';
  if(n.guest) h+=`<div class="gb"><form><input name="n" placeholder="name"><input name="w" placeholder="from"><textarea name="t" placeholder="a note"></textarea><button>sign</button></form><div class="list">${GUEST.map(g=>`<div class="e">${g[2]}<div class="who">${g[0]}, ${g[1]}</div></div>`).join('')}</div></div>`;
  h+=`<div class="gap"></div><p><a href="#${n.sec=='about'?'':n.sec}">↼ ${n.sec=='about'?'home':n.sec}</a></p></div>`;
  note.innerHTML=h; note.scrollTop=0; note.classList.add('open'); if(document.body.dataset.v!=n.sec) setView(n.sec); setActive(k);
  const form=note.querySelector('form'); if(form) form.addEventListener('submit',e=>{e.preventDefault();
    const d=new FormData(form); if(!d.get('t')) return;
    note.querySelector('.list').insertAdjacentHTML('afterbegin',`<div class="e fade">${d.get('t')}<div class="who">${d.get('n')||'anonymous'}, ${d.get('w')||'somewhere'}</div></div>`); form.reset();});
}
function route(){
  const h=decodeURIComponent(location.hash.slice(1));
  if(h.startsWith('photo/')) showPhoto(h.slice(6));
  else if(NOTES[h]) showNote(h);
  else {hidePhoto(); note.classList.remove('open'); setActive(null); setView(['writing','projects','logbook'].includes(h)?h:'about')}
}
document.addEventListener('click',e=>{
  const t=e.target.closest('[data-photo],[data-note]'); if(!t) return; e.preventDefault();
  location.hash = t.dataset.photo ? 'photo/'+t.dataset.photo : t.dataset.note;
});
const phone=()=>matchMedia('(max-width:760px)').matches;
view.addEventListener('click',e=>{if(e.target.closest('a')||phone())return; location.hash=''});
let tx=null;
view.addEventListener('touchstart',e=>{tx=e.touches[0].clientX},{passive:true});
view.addEventListener('touchend',e=>{if(tx===null)return;const dx=e.changedTouches[0].clientX-tx;tx=null;
  const h=location.hash.slice(1); if(!h.startsWith('photo/')||Math.abs(dx)<50)return; const i=P.indexOf(h.slice(6));
  location.hash='photo/'+P[(i+(dx<0?1:-1)+P.length)%P.length]});
document.addEventListener('click',e=>{const r=e.target.closest('.reveal');if(r){e.preventDefault();r.parentElement.classList.add('shown')}});
document.addEventListener('keydown',e=>{
  const h=location.hash.slice(1);
  if(e.key=='Escape') location.hash=(NOTES[h]&&NOTES[h].sec!='about')?NOTES[h].sec:'';
  if(h.startsWith('photo/')){const i=P.indexOf(h.slice(6));
    if(e.key=='ArrowRight') location.hash='photo/'+P[(i+1)%P.length];
    if(e.key=='ArrowLeft') location.hash='photo/'+P[(i-1+P.length)%P.length];}
});
addEventListener('hashchange',route); route();
