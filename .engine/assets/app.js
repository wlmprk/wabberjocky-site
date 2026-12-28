const P=__PHOTOS__, META=__META__, NOTES=__NOTES__;
const left=document.querySelector('.left'), view=document.querySelector('.view'), vimg=view.querySelector('img'), vcap=view.querySelector('.vcap'),
      note=document.querySelector('.note'), detail=document.getElementById('detail');
const thumbs={}; document.querySelectorAll('.pics img').forEach(im=>thumbs[im.dataset.photo]=im);
const GB=__GUESTBOOK__;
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
  if(n.guest) h+=`<div class="gb"><form><input name="website" class="hp" tabindex="-1" autocomplete="off"><input name="name" placeholder="name" maxlength="40"><input name="from" placeholder="from" maxlength="40"><textarea name="note" placeholder="a note" maxlength="500"></textarea><button>sign</button><span class="gbmsg mute"></span></form><div class="list"><p class="mute">loading…</p></div></div>`;
  h+=`<div class="gap"></div><p><a href="#${n.sec=='about'?'':n.sec}">↼ ${n.sec=='about'?'home':n.sec}</a></p></div>`;
  note.innerHTML=h; note.scrollTop=0; note.classList.add('open'); if(document.body.dataset.v!=n.sec) setView(n.sec); setActive(k);
  if(n.guest) loadGuestbook();
}
function entryHTML(e){const d=document.createElement('div');d.className='e';d.textContent=e.note;
  const w=document.createElement('div');w.className='who';w.textContent=[e.name,e.from].filter(Boolean).join(', ')+(e.at?' · '+(d=>String(d.getFullYear()).slice(2)+'.'+String(d.getMonth()+1).padStart(2,'0')+'.'+String(d.getDate()).padStart(2,'0'))(new Date(e.at)):'');d.appendChild(w);return d}
async function loadGuestbook(){const list=note.querySelector('.gb .list'),form=note.querySelector('.gb form'),msg=note.querySelector('.gbmsg');
  try{const r=await fetch(GB+'/entries');const es=await r.json();list.innerHTML='';
    if(!es.length)list.innerHTML='<p class="mute">no notes yet. be the first.</p>';es.forEach(e=>list.appendChild(entryHTML(e)))}
  catch(_){list.innerHTML='<p class="mute">the guestbook is resting. try again soon.</p>'}
  form.addEventListener('submit',async ev=>{ev.preventDefault();const d=Object.fromEntries(new FormData(form));if(!d.note||d.note.trim().length<2){msg.textContent='write a note first';return}
    msg.textContent='signing…';
    try{const r=await fetch(GB+'/sign',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(d)});const e=await r.json();
      if(!r.ok){msg.textContent=e.error||'something went wrong';return}
      list.querySelector('p.mute')?.remove();const el=entryHTML(e);el.classList.add('fade');list.prepend(el);form.reset();msg.textContent='thank you'}
    catch(_){msg.textContent='something went wrong'}})}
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

// links into /mise wash the page white before leaving, so the black site turns into the white one
document.addEventListener('click',e=>{const a=e.target.closest('a[href^="/mise"]');if(!a||e.metaKey||e.ctrlKey)return;
  e.preventDefault();document.querySelector('.wash').classList.add('on');setTimeout(()=>location.href=a.getAttribute('href'),430)});
addEventListener('pageshow',()=>document.querySelector('.wash')?.classList.remove('on'));
