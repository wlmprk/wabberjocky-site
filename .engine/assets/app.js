const P=__PHOTOS__, META=__META__, NOTES=__NOTES__, CX=__CRYPTICS__;
const left=document.querySelector('.left'), view=document.querySelector('.view'), vimg=view.querySelector('img'), vcap=view.querySelector('.vcap'),
      note=document.querySelector('.note'), detail=document.getElementById('detail');
const thumbs={}; document.querySelectorAll('.pics img').forEach(im=>thumbs[im.dataset.photo]=im);
const BUILD=__BUILD__, GB=__GUESTBOOK__, CAL=__CAL__, SUB=__SUB__;
let lastThumb=null;
function cap(f){const m=META[f]||{};return m.cap||''}
function setActive(k){document.querySelectorAll('.text [data-note]').forEach(a=>a.classList.toggle('on',a.dataset.note==k))}
const TITLE=document.title;
function setView(v){document.body.dataset.v=v;document.title=v=='blog'?'will’s blog':TITLE;document.querySelectorAll('.top nav a').forEach(a=>a.classList.toggle('on',a.dataset.v==v));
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
  detail.innerHTML=`<p class="mute">${m.date||''}</p>${cap(f)?`<p class="cap">${cap(f)}</p>`:'<div class="gap"></div>'}
  <p class="nav">${i<0?'':`<a href="#photo/${P[(i-1+P.length)%P.length]}">← prev</a><a href="#photo/${P[(i+1)%P.length]}">next →</a>`}<a href="#">${i<0?'back':'back to the wall'}</a></p>`;
  detail.classList.remove('fade');void detail.offsetWidth;detail.classList.add('fade');
  vcap.innerHTML=detail.innerHTML;
}
function hidePhoto(){view.classList.remove('open');left.classList.remove('dim');document.body.classList.remove('photo')}

function showNote(k){
  hidePhoto(); const n=NOTES[k]; if(!n) return;
  let h=`<a class="x" href="#">close ✕</a><div class="inner">${n.lead?`<p class="lead">${n.lead}</p>`:''}`;
  if(n.date) h+=`<p class="mute" style="margin:-16px 0 24px">${n.date}</p>`;
  if(n.video) h+='<div class="vid">▶ film plays here</div>';
  if(n.yt) h+=`<a class="film" href="https://www.youtube.com/watch?v=${n.yt}" target="_blank" rel="noopener"><img src="https://i.ytimg.com/vi/${n.yt}/maxresdefault.jpg" alt="" loading="lazy"><span class="play">▶&nbsp; watch the film</span></a>`; // the owner turned off playing on other sites, so the still opens youtube
  if(n.body) h+=n.body.map(p=>`<p class="b">${p}</p>`).join('')+'<div class="gap"></div>';
  if(n.issues&&n.issues.length) h+=n.issues.some(i=>i.mag)
    ? '<p class="h">issues</p><div class="mags">'+n.issues.map(i=>`<a class="mag${i.feature?' feat':''}" style="--r:${i.mag?i.mag.ratio:.68}" href="${i.mag?'#read/'+i.mag.stem:'#pdf/'+encodeURIComponent(i.pdf)}"><span class="cv">${i.mag?`<img src="pdfs/${i.mag.stem}/cover.jpg" loading="lazy" alt="">`:''}${i.feature?'<span class="ftag">★ featuring me</span>':''}</span><span class="mn">${i.name}</span>${i.role?`<span class="pres">${i.role}</span>`:''}${i.feature&&i.mag?`<span class="fjump" data-href="#read/${i.mag.stem}/p${i.feature}">read my feature →</span>`:''}</a>`).join('')+'</div><div class="gap"></div>'
    : '<p class="h">issues</p><ul class="plain issues">'+n.issues.map(i=>`<li>${i.pdf?`<a href="#pdf/${encodeURIComponent(i.pdf)}">${i.name}</a>`:i.name}${i.role?` <span class="pres">${i.role}</span>`:''}</li>`).join('')+'</ul><div class="gap"></div>';
  if(n.html) h+=n.html;
  if(n.rows) h+='<div class="rows">'+n.rows.map(r=>`<span class="l">${r[0]}</span><span>${r[1]}</span>`).join('')+'</div>';
  if(n.list) h+='<div class="gap"></div><p class="h">pieces</p><ul class="plain">'+Object.keys(NOTES).filter(x=>x[0]=='w').map(x=>`<li><span class="mute">${NOTES[x].date}</span>&nbsp;&nbsp;<a data-note="${x}">${NOTES[x].lead.replace(/\.$/,'')}</a></li>`).join('')+'</ul>';
  if(n.item) h+=shopItem(n.item);
  if(n.essay) h+=`<p class="lead" style="margin-bottom:6px">${n.essay.title}</p><p class="mute">${n.essay.no} · ${n.essay.date} · ${n.essay.words.toLocaleString('en-US')} words</p><div class="gap"></div><div class="ess"><p class="mute">opening…</p></div>
    <div class="eend"><p class="mute">get the next one by email</p><form class="subf"><input type="email" name="email" placeholder="your email" required autocomplete="email"><button>subscribe</button><span class="submsg mute"></span></form>${n.essay.link?`<p class="mute sm" style="margin-top:14px"><a href="${n.essay.link}" target="_blank" rel="noopener">read it on substack ↗</a></p>`:''}</div>`;
  if(n.thanks) h+='<div class="ty"></div>';
  if(n.book) h+='<div class="bk"></div>';
  if(n.cryptic) h+='<div class="cx"></div>';
  if(n.circle) h+='<div class="circ"></div>';
  if(n.angle) h+='<div class="ang"></div>';
  if(n.guest) h+=`<div class="gb"><form><input name="website" class="hp" tabindex="-1" autocomplete="off"><input name="name" placeholder="name" maxlength="40"><textarea name="note" placeholder="note" maxlength="500"></textarea><div class="selfie"><label><input type="file" accept="image/*" capture="user" hidden><span class="pick">+ leave a selfie</span></label><span class="sp" hidden><img alt=""><a class="unpick">remove</a></span></div><button>sign</button><span class="gbmsg mute"></span></form><div class="list"><p class="mute">loading…</p></div></div>`;
  h+=`<div class="gap"></div><p><a href="#${n.sec=='about'?'':n.sec}">↼ ${n.sec=='about'?'home':n.sec=='shop'?'gift shop':n.sec}</a></p></div>`;
  note.innerHTML=h; note.scrollTop=0; note.classList.add('open'); if(document.body.dataset.v!=n.sec) setView(n.sec); setActive(k);
  if(n.guest) loadGuestbook();
  if(n.thanks) setTimeout(orderStatus);
  if(n.essay) document.title=n.essay.title.replace(/&amp;/g,'&').replace(/&#39;|&#x27;/g,"'").replace(/&quot;/g,'"')+' · will’s blog';
  if(n.essay) fetch('blog/'+n.essay.no+'.json?v='+BUILD).then(r=>r.json()).then(j=>{const el=note.querySelector('.ess');if(el)el.innerHTML=j.body}).catch(()=>{const el=note.querySelector('.ess');if(el)el.innerHTML=`<p class="b">this one didn't load. <a href="${n.essay.link||SUB}" target="_blank" rel="noopener">read it on substack ↗</a></p>`});
  if(n.book) setTimeout(startBooking);
  if(n.cryptic&&!location.hash.startsWith('#cryptic/')) setTimeout(()=>cryptic());
  if(n.circle) setTimeout(circleGame);
  if(n.angle) setTimeout(angleGame);  // after the booking code below has loaded
}
function entryHTML(e){const d=document.createElement('div');d.className='e';
  if(e.img&&e.id){const im=document.createElement('img');im.className='gbimg';im.loading='lazy';im.alt='';im.src=GB+'/img/'+e.id;d.appendChild(im)}
  if(e.note){const t=document.createElement('div');t.textContent=e.note;d.appendChild(t)}
  const w=document.createElement('div');w.className='who';w.textContent='— '+(e.name||'anonymous')+(e.at?' · '+(d=>String(d.getFullYear()).slice(2)+'.'+String(d.getMonth()+1).padStart(2,'0')+'.'+String(d.getDate()).padStart(2,'0'))(new Date(e.at)):'');d.appendChild(w);return d}
async function loadGuestbook(){const list=note.querySelector('.gb .list'),form=note.querySelector('.gb form'),msg=note.querySelector('.gbmsg');
  try{const r=await fetch(GB+'/entries');const es=await r.json();list.innerHTML='';
    if(!es.length)list.innerHTML='<p class="mute">no notes yet. be the first.</p>';es.forEach(e=>list.appendChild(entryHTML(e)))}
  catch(_){list.innerHTML='<p class="mute">the guestbook is resting. try again soon.</p>'}
  let photo=null;const fi=form.querySelector('.selfie input'),sp=form.querySelector('.sp'),pick=form.querySelector('.pick');
  fi.addEventListener('change',async()=>{const f=fi.files[0];if(!f)return;msg.textContent='getting your photo ready…';
    try{photo=await shrink(f);sp.querySelector('img').src=photo;sp.hidden=false;pick.hidden=true;msg.textContent=''}catch(_){photo=null;msg.textContent="that photo didn't work. try another"}});
  form.querySelector('.unpick').addEventListener('click',()=>{photo=null;fi.value='';sp.hidden=true;pick.hidden=false});
  form.addEventListener('submit',async ev=>{ev.preventDefault();const d=Object.fromEntries(new FormData(form));delete d[''];if(photo)d.photo=photo;
    if((!d.note||d.note.trim().length<2)&&!photo){msg.textContent='write a note or leave a selfie';return}
    msg.textContent='signing…';
    try{const r=await fetch(GB+'/sign',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(d)});const e=await r.json();
      if(!r.ok){msg.textContent=e.error||'something went wrong';return}
      list.querySelector('p.mute')?.remove();const el=entryHTML(e);el.classList.add('fade');list.prepend(el);form.reset();photo=null;sp.hidden=true;pick.hidden=false;msg.textContent='thank you'}
    catch(_){msg.textContent='something went wrong'}})}
// a selfie is shrunk on the phone before it's sent: longest side 720px, jpeg, turned the right way up
async function shrink(file){
  const bm=await createImageBitmap(file,{imageOrientation:'from-image'});
  const k=Math.min(1,720/Math.max(bm.width,bm.height)),c=document.createElement('canvas');
  c.width=Math.round(bm.width*k);c.height=Math.round(bm.height*k);c.getContext('2d').drawImage(bm,0,0,c.width,c.height);
  let q=.82,url=c.toDataURL('image/jpeg',q);while(url.length>500000&&q>.4){q-=.12;url=c.toDataURL('image/jpeg',q)}
  return url}
function route(){
  const h=decodeURIComponent(location.hash.slice(1));
  if(!h.startsWith('read/')) closeMag();
  if(h.startsWith('read/')) openMag(h.slice(5));
  else if(h.startsWith('pdf/')&&MAGS[h.slice(4)]) location.replace('#read/'+MAGS[h.slice(4)].stem);
  else if(h.startsWith('photo/')) showPhoto(h.slice(6));
  else if(h.startsWith('pdf/')) showPdf(h.slice(4));
  else if(h.startsWith('cryptic/')) {showNote('cryptic');setTimeout(()=>cryptic(h.split('/')[1]))}
  else if(h==='game') location.replace('#'+nextGame());
  else if(NOTES[h]) showNote(h);
  else {hidePhoto(); note.classList.remove('open'); setActive(null); setView(['projects','lists','shop','blog'].includes(h)?h:'about')}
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
  if(h.startsWith('read/')){if(e.key=='Escape')location.hash=MG.back||'projects';if(e.key=='ArrowRight')magGo(1);if(e.key=='ArrowLeft')magGo(-1);return}
  if(e.key=='Escape') location.hash=(NOTES[h]&&NOTES[h].sec!='about')?NOTES[h].sec:'';
  if(h.startsWith('photo/')){const i=P.indexOf(h.slice(6));
    if(e.key=='ArrowRight') location.hash='photo/'+P[(i+1)%P.length];
    if(e.key=='ArrowLeft') location.hash='photo/'+P[(i-1+P.length)%P.length];}
});
// gift shop: each thing is a paper object with a hang tag. buying goes to its stripe payment link;
// stripe sends the buyer back to /?order=SESSION, and the guestbook worker hands over the file once stripe says it's paid.
function shopItem(it){
  const mail=`mailto:email@wabberjocky.co?subject=${encodeURIComponent('gift shop: '+it.name.replace(/&amp;/g,'&'))}&body=${encodeURIComponent("hi will, i'd like to buy your "+it.name.replace(/&amp;/g,'&')+' ($'+it.price+').')}`;
  return `<div class="obj"><div class="paper"><span class="pk">${it.kind}</span><span class="pt">${it.name}</span><span class="pb">will 건 park</span></div><div class="htag"><span>$${it.price}</span></div></div>
  <p class="lead" style="margin:34px 0 6px">${it.name}</p><p class="mute">${it.kind?it.kind+' · ':''}$${it.price}</p><div class="gap"></div>
  ${it.blurb?`<p class="b">${it.blurb}</p>`:''}<div class="gap"></div>
  ${it.buy?`<p><a class="buy" href="${it.buy}">buy it for $${it.price} →</a></p><p class="mute sm">secure checkout by stripe. the file is yours right after you pay.</p>`
          :`<p><a class="buy" href="${mail}">ask to buy it →</a></p><p class="mute sm">checkout opens soon. for now, write and i'll send it over.</p>`}
  ${it.preview&&it.preview.length?`<div class="gap"></div><p class="h">${it.plabel}</p><div class="sample">${it.preview.join('')}</div>
  ${it.pend?`<p class="rest">${it.pend}</p>`:'<div class="gap"></div>'}<p><a class="buy" href="${it.buy||mail}">keep reading for $${it.price} →</a></p>`:''}`;
}
const ORDER=new URLSearchParams(location.search).get('order');
if(ORDER){NOTES.thanks={sec:'shop',lead:'thank you for shopping.',thanks:true};history.replaceState(null,'',location.pathname+'#thanks')}
async function orderStatus(tries=0){const el=note.querySelector('.ty');if(!el||!ORDER)return;
  try{const r=await fetch(GB+'/shop/order/'+encodeURIComponent(ORDER));const j=await r.json();
    if(j.paid&&j.ready===false){el.innerHTML=`<p class="b">payment received. thank you.</p><p class="b">your ${j.name.replace(/[<>&"]/g,'')} is being wrapped by hand and will reach ${j.email?j.email.replace(/[<>&"]/g,''):'your inbox'} within a day. a receipt is already in your email.</p>`;return}
    if(j.paid){el.innerHTML=`<p class="b">your ${j.name.replace(/[<>&"]/g,'')} is ready.</p><div class="gap"></div><p><a class="buy" href="${GB}/shop/download/${encodeURIComponent(ORDER)}">download the ${j.kind||'file'} ↓</a></p><p class="mute sm">save it somewhere safe. this link works ${j.left} more time${j.left==1?'':'s'} for 30 days. a receipt is in your email.</p>`;return}
    if(j.error&&r.status!=404){el.innerHTML=`<p class="b">${j.error}</p>`;return}}catch(_){}
  if(tries<20){el.innerHTML='<p class="mute">wrapping it up…</p>';setTimeout(()=>orderStatus(tries+1),1500);return}
  el.innerHTML='<p class="b">your payment went through, but the file is taking a while. write to <a href="mailto:email@wabberjocky.co?subject=gift shop order">email@wabberjocky.co</a> and i\'ll send it right away.</p>'}

// blog: covers on the left light up with their row on the right, and the other way round
document.addEventListener('mouseover',e=>{const a=e.target.closest('.bwall a,.bl a');const no=a&&(a.dataset.no||(a.dataset.note||'').split('/')[1]);
  document.querySelectorAll('.bwall a,.bl a').forEach(x=>x.classList.toggle('hot',!!no&&(x.dataset.no||(x.dataset.note||'').split('/')[1])==no));
  document.querySelector('.bwall')?.classList.toggle('hov',!!no)});
// subscribe: keep a copy of the address, then open substack with it filled in (substack only takes signups on its own page)
document.addEventListener('submit',e=>{const f=e.target.closest('.subf');if(!f)return;e.preventDefault();
  const email=f.email.value.trim(),msg=f.querySelector('.submsg');if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)){msg.textContent='check that email';return}
  window.open(SUB+'/subscribe?email='+encodeURIComponent(email)+'&utm_source=wabberjocky.co','_blank','noopener');
  fetch(GB+'/subscribe',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email})}).catch(()=>{});
  msg.textContent='almost there: press subscribe on the substack tab that just opened.';f.reset()});


// magazines: a row of covers opens into a book you page through, two pages at a time (one on a phone)
const MAGS={}; // "file.pdf" -> {stem, pages, ratio, name, role, back}
for(const k in NOTES)(NOTES[k].issues||[]).forEach(i=>{if(i.mag)MAGS[i.pdf]={...i.mag,name:i.name,role:i.role,feature:i.feature,back:k}});
document.addEventListener('click',e=>{const j=e.target.closest('.fjump');if(j){e.preventDefault();e.stopPropagation();location.hash=j.dataset.href}},true);
const MG={el:null,stem:null,k:0,busy:false};
const magBy=stem=>Object.values(MAGS).find(m=>m.stem==stem);
const pimg=(m,n)=>n>=1&&n<=m.pages?`pdfs/${m.stem}/${String(n).padStart(3,'0')}.jpg`:'';
function magSingle(){return innerWidth<760||innerWidth/innerHeight<1}
function magBuild(){
  if(MG.el)return MG.el;
  const el=document.createElement('div');el.className='mg';
  el.innerHTML=`<div class="mg-top"><span class="mg-t"></span><a class="mg-feat"></a><span class="mg-n mute"></span><a class="mg-x">close ✕</a></div>
  <div class="mg-stage"><div class="mg-book"><div class="mg-p mg-l"><img alt=""></div><div class="mg-p mg-r"><img alt=""></div>
  <div class="mg-leaf"><div class="mg-f"><img alt=""></div><div class="mg-b"><img alt=""></div></div></div>
  <a class="mg-a mg-prev" aria-label="previous">‹</a><a class="mg-a mg-next" aria-label="next">›</a></div>
  <div class="mg-foot"><div class="mg-bar"><i></i></div><a class="mg-dl mute" target="_blank" rel="noopener">pdf ↓</a></div>`;
  document.body.appendChild(el);MG.el=el;
  el.querySelector('.mg-x').onclick=()=>{location.hash=MG.back||'projects'};
  el.querySelector('.mg-prev').onclick=()=>magGo(-1);el.querySelector('.mg-next').onclick=()=>magGo(1);
  const st=el.querySelector('.mg-stage');let x0=null,y0=0;
  st.addEventListener('pointerdown',e=>{if(e.target.closest('.mg-a'))return;x0=e.clientX;y0=e.clientY});
  st.addEventListener('pointerup',e=>{if(x0===null)return;const dx=e.clientX-x0,dy=e.clientY-y0;x0=null;
    if(Math.abs(dx)>40&&Math.abs(dx)>Math.abs(dy))magGo(dx<0?1:-1);
    else if(Math.abs(dx)<8&&Math.abs(dy)<8){const b=el.querySelector('.mg-book').getBoundingClientRect();magGo(e.clientX>b.left+b.width/2?1:-1)}});
  addEventListener('resize',()=>{if(MG.stem){magFit();magShow()}});
  return el}
function magFit(){const m=magBy(MG.stem),el=MG.el,single=magSingle();
  const W=innerWidth-(single?24:160),H=innerHeight-(single?120:150);
  let ph=H,pw=ph*m.ratio;const per=single?1:2;if(pw*per>W){pw=W/per;ph=pw/m.ratio}
  el.style.setProperty('--pw',Math.floor(pw)+'px');el.style.setProperty('--ph',Math.floor(ph)+'px');el.classList.toggle('single',single)}
function magPages(k){const m=magBy(MG.stem);return magSingle()?[0,k+1]:[2*k,2*k+1>m.pages?0:2*k+1]}
function magLast(){const m=magBy(MG.stem);return magSingle()?m.pages-1:Math.floor(m.pages/2)}
function magShow(){const m=magBy(MG.stem),el=MG.el,[l,r]=magPages(MG.k),single=magSingle();
  const set=(sel,n)=>{const d=el.querySelector(sel),i=d.querySelector('img');d.classList.toggle('none',!n);if(n&&i.getAttribute('src')!=pimg(m,n))i.src=pimg(m,n)};
  set('.mg-l',single?0:l);set('.mg-r',r);
  el.querySelector('.mg-book').style.transform=single?'':(!l?'translateX(calc(var(--pw) * -.5))':!r?'translateX(calc(var(--pw) * .5))':'');
  el.querySelector('.mg-n').textContent=single||!l||!r?`${l||r} / ${m.pages}`:`${l}–${r} / ${m.pages}`;
  el.querySelector('.mg-bar i').style.width=(100*(r||l)/m.pages)+'%';
  el.querySelector('.mg-prev').classList.toggle('off',MG.k==0);el.querySelector('.mg-next').classList.toggle('off',MG.k>=magLast());
  for(let n=Math.max(1,(r||l)-3);n<=Math.min(m.pages,(r||l)+5);n++){const im=new Image();im.src=pimg(m,n)}
  history.replaceState(null,'','#read/'+MG.stem+(MG.k?'/'+MG.k:''))}
function magGo(d){const el=MG.el;if(!el||MG.busy)return;const k=MG.k+d;if(k<0||k>magLast())return;
  const m=magBy(MG.stem),single=magSingle(),[l0,r0]=magPages(MG.k),[l1,r1]=magPages(k);
  const leaf=el.querySelector('.mg-leaf'),f=leaf.querySelector('.mg-f img'),b=leaf.querySelector('.mg-b img');
  MG.busy=true;
  if(single){ // one page: the current page lifts away to the left; going back, the previous page swings in
    if(d>0){f.src=pimg(m,r0);b.removeAttribute('src');el.querySelector('.mg-r img').src=pimg(m,r1);leaf.className='mg-leaf on fwd one'}
    else{f.src=pimg(m,r1);b.removeAttribute('src');leaf.className='mg-leaf on back one'}
  }else if(d>0){ // the right page turns over onto the left
    f.src=pimg(m,r0);b.src=pimg(m,l1);leaf.querySelector('.mg-b').classList.toggle('none',!l1);
    const R=el.querySelector('.mg-r');R.classList.toggle('none',!r1);if(r1)R.querySelector('img').src=pimg(m,r1);
    leaf.className='mg-leaf on fwd';
  }else{ // the left page turns back onto the right
    f.src=pimg(m,l0);b.src=pimg(m,r1);
    const L=el.querySelector('.mg-l');L.classList.toggle('none',!l1);if(l1)L.querySelector('img').src=pimg(m,l1);
    leaf.className='mg-leaf on back';
  }
  const book=el.querySelector('.mg-book');
  if(!single)book.style.transform=!l1?'translateX(calc(var(--pw) * -.5))':!r1?'translateX(calc(var(--pw) * .5))':'';
  void leaf.offsetWidth;leaf.classList.add('go');
  setTimeout(()=>{MG.k=k;leaf.className='mg-leaf';magShow();MG.busy=false},single?620:860)}
function openMag(arg){let [stem,k]=arg.split('/');const m=magBy(stem);if(!m){location.hash='projects';return}
  if(k&&k[0]=='p'){const n=+k.slice(1)||1;k=magSingle()?n-1:Math.floor(n/2);if(MG.stem==stem&&MG.el.classList.contains('open')){MG.k=k;magShow();return}}
  const el=magBuild(),fresh=MG.stem!=stem||!el.classList.contains('open');
  MG.stem=stem;MG.back=m.back;if(fresh){MG.k=Math.min(+k||0,999);el.querySelector('.mg-t').innerHTML='ratrock · '+m.name;
    el.querySelector('.mg-dl').href='pdfs/'+stem+'.pdf';
    const fl=el.querySelector('.mg-feat');fl.hidden=!m.feature;if(m.feature){fl.textContent='★ my feature';fl.onclick=()=>{const k=magSingle()?m.feature-1:Math.floor(m.feature/2);if(k!=MG.k){MG.k=k;magShow()}}}document.title='ratrock · '+m.name.replace(/&amp;/g,'&')}
  magFit();MG.k=Math.min(MG.k,magLast());magShow();
  if(fresh){el.classList.remove('open');void el.offsetWidth;el.classList.add('open');document.body.classList.add('reading')}}
function closeMag(){if(!MG.el||!MG.el.classList.contains('open'))return;MG.el.classList.remove('open');document.body.classList.remove('reading');MG.stem=null;document.title=TITLE}

addEventListener('hashchange',route); route();


document.addEventListener('click',e=>{const r=e.target.closest('.reveal-here');if(r){e.preventDefault();r.closest('.hide').classList.toggle('shown')}});

// booking: a small cal.com of our own. times come from cal.com (which reads will's google calendar);
// the page only shows them and books the one picked.
var TZ=Intl.DateTimeFormat().resolvedOptions().timeZone;
const two=n=>String(n).padStart(2,'0'), ymd=d=>d.getFullYear()+'-'+two(d.getMonth()+1)+'-'+two(d.getDate());
var KINDS={call:{label:'a call',sub:'30 minutes on google meet'},tour:{label:'a tour of telos.haus',sub:'in person, brooklyn'}};
var bk={kind:null,days:{},day:null,slot:null};
function startBooking(){bk={kind:null,days:{},day:null,slot:null};drawBooking()}
function drawBooking(msg){
  const el=note.querySelector('.bk'); if(!el) return;
  if(CAL.page){const u=CAL.page+(CAL.page.includes('google.com')&&!CAL.page.includes('gv=')?(CAL.page.includes('?')?'&':'?')+'gv=true':'');
    el.innerHTML=`<p class="b mute">pick a 30-minute time. you'll get a google meet link and a calendar invite.</p><iframe class="gcal" src="${u}"></iframe>`;return}
  if(!CAL.user){el.innerHTML=`<p class="b">online booking opens soon. until then, write to <a href="mailto:${CAL.email}?subject=booking">${CAL.email}</a> with a few times that work and i'll send an invite.</p>`;return}
  let h='<div class="rows bkr"><span class="l">for</span><span>'+Object.entries(KINDS).map(([k,v])=>`<a class="opt${bk.kind==k?' on':''}" data-kind="${k}">${v.label}</a>`).join(' &nbsp;·&nbsp; ')+'</span>';
  if(bk.kind){
    h+=`<span class="l"></span><span class="mute">${KINDS[bk.kind].sub}</span><span class="l">day</span><span class="days">`;
    const keys=Object.keys(bk.days);
    h+= bk.loading?'<span class="mute">finding times…</span>':(keys.length?keys.map(d=>{const t=new Date(d+'T12:00');return `<a class="opt${bk.day==d?' on':''}" data-day="${d}">${t.toLocaleDateString(undefined,{weekday:'short'}).toLowerCase()} ${t.getDate()}</a>`}).join(' '):'<span class="mute">no open times in the next two weeks. <a href="mailto:'+CAL.email+'">email me</a>.</span>');
    h+='</span>';
    if(bk.day){h+='<span class="l">time</span><span class="days">'+bk.days[bk.day].map(s=>{const t=new Date(s.start);return `<a class="opt${bk.slot==s.start?' on':''}" data-slot="${s.start}">${t.toLocaleTimeString(undefined,{hour:'numeric',minute:'2-digit'}).toLowerCase().replace(' ','')}</a>`}).join(' ')+`</span><span class="l"></span><span class="mute">times in ${TZ.replace('_',' ').toLowerCase()}</span>`}
  }
  h+='</div>';
  if(bk.slot) h+=`<form class="bkf"><input name="name" placeholder="name" required maxlength="60"><input name="email" type="email" placeholder="email" required><textarea name="notes" placeholder="what would you like to talk about? (optional)" maxlength="500"></textarea><button>book ${new Date(bk.slot).toLocaleString(undefined,{weekday:'long',month:'short',day:'numeric',hour:'numeric',minute:'2-digit'}).toLowerCase()}</button><span class="bkmsg mute">${msg||''}</span></form>`;
  el.innerHTML=h;
}
async function loadSlots(){
  bk.loading=true;bk.days={};bk.day=null;bk.slot=null;drawBooking();
  const s=new Date(),e=new Date(Date.now()+14*864e5);
  try{const r=await fetch(`https://api.cal.com/v2/slots?eventTypeSlug=${encodeURIComponent(CAL[bk.kind])}&username=${encodeURIComponent(CAL.user)}&start=${ymd(s)}&end=${ymd(e)}&timeZone=${encodeURIComponent(TZ)}`,{headers:{'cal-api-version':'2024-09-04'}});
    const j=await r.json(); bk.days=j.data||{}; Object.keys(bk.days).forEach(k=>{if(!bk.days[k].length)delete bk.days[k]})}
  catch(_){bk.days={}}
  bk.loading=false;drawBooking();
}
document.addEventListener('click',e=>{const a=e.target.closest('.bk [data-kind],.bk [data-day],.bk [data-slot]');if(!a)return;e.preventDefault();
  if(a.dataset.kind){bk.kind=a.dataset.kind;loadSlots();return}
  if(a.dataset.day){bk.day=a.dataset.day;bk.slot=null}
  if(a.dataset.slot){bk.slot=a.dataset.slot}
  drawBooking();});
document.addEventListener('submit',async e=>{const f=e.target.closest('.bkf');if(!f)return;e.preventDefault();
  const d=Object.fromEntries(new FormData(f)),btn=f.querySelector('button'),msg=f.querySelector('.bkmsg');btn.disabled=true;msg.textContent='booking…';
  try{const r=await fetch('https://api.cal.com/v2/bookings',{method:'POST',headers:{'content-type':'application/json','cal-api-version':'2024-08-13'},
      body:JSON.stringify({start:new Date(bk.slot).toISOString(),eventTypeSlug:CAL[bk.kind],username:CAL.user,attendee:{name:d.name,email:d.email,timeZone:TZ},bookingFieldsResponses:d.notes?{notes:d.notes}:undefined})});
    const j=await r.json();
    if(!r.ok||j.status!=='success'){btn.disabled=false;msg.textContent=(j.error&&j.error.message)||'that time was just taken. pick another.';return}
    note.querySelector('.bk').innerHTML=`<p class="b">booked. an invite is on its way to ${d.email.replace(/[<>&"]/g,'')}${bk.kind=='call'?' with the google meet link':''}. talk soon.</p>`;
  }catch(_){btn.disabled=false;msg.textContent='something went wrong. try again, or email '+CAL.email}
});

// a pdf (like a magazine issue) opens on the left screen
function showPdf(f){hidePhoto();const src='pdfs/'+f;
  note.innerHTML=`<a class="x" href="#projects">close ✕</a><div class="inner wide"><p class="mute" style="margin-bottom:14px">${decodeURIComponent(f).replace(/[<>&]/g,'')} &nbsp;·&nbsp; <a href="${src}" target="_blank" rel="noopener">open full screen ↗</a></p><iframe class="pdf" src="${src}#view=FitH"></iframe></div>`;
  note.classList.add('open');setView('projects')}

// lists: tap a tag to see only that list
document.addEventListener('click',e=>{const t=e.target.closest('.tag');if(!t)return;e.preventDefault();const tag=t.dataset.tag;
  const root=t.closest('.inner')||document;
  root.querySelectorAll('.tags .tag').forEach(a=>a.classList.toggle('on',a.dataset.tag===tag));
  root.querySelectorAll('.feed li').forEach(li=>li.style.display=(!tag||li.dataset.tags.split(' ').includes(tag))?'':'none')});
// portfolio photos: tap to see one big, tap again to go back
document.addEventListener('click',e=>{const f=e.target.closest('.pf figure');if(f){f.parentElement.classList.toggle('one');f.classList.toggle('big');if(f.classList.contains('big'))f.scrollIntoView({block:'start'})}});

// footer: the date and time in new york, 24-hour
const clockEl=document.querySelector('.clock');
function tick(){if(!clockEl)return;const p=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date()).map(x=>[x.type,x.value]));
  clockEl.textContent=`${p.year}.${p.month}.${p.day} ${p.hour}:${p.minute}`}
tick();setInterval(tick,10000);

// guestbook admin: open wabberjocky.co/?gbkey=... once on a device and every note gets a delete link there
(function(){const m=location.search.match(/[?&]gbkey=([\w-]+)/);if(m){localStorage.setItem('gbkey',m[1]);history.replaceState(null,'',location.pathname+location.hash)}})();
const GBKEY=localStorage.getItem('gbkey');
const _entryHTML=entryHTML;
entryHTML=function(e){const d=_entryHTML(e);if(GBKEY&&e.id){const x=document.createElement('a');x.className='del';x.textContent='delete';
  x.onclick=async ev=>{ev.preventDefault();if(!confirm('delete this note?'))return;
    const r=await fetch(GB+'/entries/'+e.id,{method:'DELETE',headers:{'x-admin':GBKEY}});if(r.ok)d.remove();else alert('could not delete')};d.querySelector('.who').append(' · ',x)}return d};

// a random note: read one from a past traveler, then leave one for the next
document.addEventListener('click',async e=>{const a=e.target.closest('[data-note="random"]');if(!a)return;e.preventDefault();e.stopImmediatePropagation();
  const box=document.querySelector('.rnd-box');if(!box)return;box.innerHTML='<p class="mute">reaching into the jar…</p>';
  try{const es=(await (await fetch(GB+'/entries')).json()).filter(x=>x.note);
    if(!es.length){box.innerHTML='<p class="mute">the jar is empty. be the first:</p>';return leaveOne(box)}
    const n=es[Math.floor(Math.random()*es.length)];box.innerHTML='';
    const q=document.createElement('blockquote');q.className='slip fade';q.textContent='“'+n.note+'”';
    const w=document.createElement('span');w.className='mute';w.textContent=' — '+(n.name||'anonymous');q.append(w);box.append(q);
    const nav=document.createElement('p');nav.className='mute';nav.innerHTML='<a data-note="random">another</a> &nbsp;·&nbsp; <a class="leave">leave one for the next traveler</a>';box.append(nav);
    nav.querySelector('.leave').onclick=ev=>{ev.preventDefault();nav.remove();leaveOne(box)};
  }catch(_){box.innerHTML='<p class="mute">the jar is stuck. try again soon.</p>'}
},true);
function leaveOne(box){const f=document.createElement('form');f.className='slipf fade';
  f.innerHTML='<input name="website" class="hp" tabindex="-1" autocomplete="off"><textarea name="note" placeholder="a note for whoever comes next" maxlength="500" required></textarea><input name="name" placeholder="your name" maxlength="40"><button>drop it in</button><span class="mute msg"></span>';
  box.append(f);f.querySelector('textarea').focus();
  f.onsubmit=async ev=>{ev.preventDefault();const d=Object.fromEntries(new FormData(f));const msg=f.querySelector('.msg');msg.textContent='…';
    try{const r=await fetch(GB+'/sign',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(d)});const j=await r.json();
      if(!r.ok){msg.textContent=j.error||'something went wrong';return}
      f.outerHTML='<p class="fade">thank you. someone will find it. <a data-note="random">read another</a></p>'}catch(_){msg.textContent='something went wrong'}}}

// captions written in the caption game show up right away, before they're saved into photos.md
(async()=>{if(!GB)return;try{const c=await (await fetch(GB+'/captions')).json();
  const esc=t=>t.replace(/[&<>"]/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[x])).replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g,'<a href="$2" target="_blank" rel="noopener">$1</a>');
  for(const [f,v] of Object.entries(c)){if(!META[f])continue;META[f].cap=v.cap?esc(v.cap):'';META[f].date=[META[f].d,v.place&&esc(v.place)].filter(Boolean).join(' · ')}
  const h=location.hash.slice(1);if(h.startsWith('photo/'))showPhoto(h.slice(6))}catch(_){}})();

// cryptic: one clue at a time, like minute cryptic. letters in boxes, hints one by one, par like golf.
function cryptic(n){
  const box=note.querySelector('.cx');if(!box)return;localStorage.setItem('last-game','cryptic');
  if(!CX.length){box.innerHTML='<p>cryptic clues written by me. the first ones are coming soon.</p>';return}
  const ALL=CX.slice().reverse(), solved=j=>(JSON.parse(localStorage.getItem('cx-'+(j+1))||'{}')).done;  // no. 1 is the oldest
  let idx=n?Math.min(ALL.length,Math.max(1,parseInt(n,10)))-1:ALL.findIndex((x,j)=>!solved(j));if(idx<0)idx=0;
  const c=ALL[idx], no=idx+1;
  const ans=atob(c.answer), key='cx-'+no, st=JSON.parse(localStorage.getItem(key)||'{"h":0,"r":[],"done":false,"g":""}');
  const par=Math.ceil(Math.ceil(ans.length/2)/2)+1;
  const hints=(c.definition?['the definition is underlined.']:[]).concat(c.hints);
  const clue=()=>{let t=c.clue.replace(/[&<>]/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[x]));
    if(c.definition&&st.h>0){const d=c.definition.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');t=t.replace(new RegExp('('+d+')','i'),'<u>$1</u>')}return t};
  let k=0;const cells=[...c.shape].map(ch=>ch==='_'?`<input class="cl" maxlength="1" data-i="${k++}" autocomplete="off" autocapitalize="characters" spellcheck="false">`:ch===' '?'<span class="sp"></span>':`<span class="hy">${ch}</span>`).join('');
  const score=st.h+st.r.length;
  box.innerHTML=`<p class="mute">no. ${no} of ${ALL.length}</p>
   <p class="lead cxclue">${clue()} <span class="mute">(${c.enum})</span></p>
   <div class="cells">${cells}</div>
   <p class="cxbtn"><a data-a="check">check</a><a data-a="hint">hint${hints.length-st.h>0?` (${hints.length-st.h} left)`:''}</a><a data-a="letter">reveal a letter</a><a data-a="give">give up</a></p>
   <p class="cxmsg mute">${st.done?'':`par ${par}. every hint or letter you reveal counts one, like golf.`}</p>
   <ol class="cxhints">${hints.slice(0,st.h).map(x=>`<li>${x}</li>`).join('')}</ol>
   <div class="cxdone"></div>
   <div class="gap"></div><p class="cxall">${ALL.map((x,j)=>`<a href="#cryptic/${j+1}" class="${j==idx?'on':''}${solved(j)?' done':''}">${j+1}</a>`).join(' ')}</p>`;
  const ins=[...box.querySelectorAll('.cl')];
  ins.forEach((el,i)=>{el.value=(st.g||'')[i]||'';if(st.r.includes(i)){el.value=ans[i];el.classList.add('rv');el.readOnly=true}
    el.addEventListener('input',()=>{el.value=el.value.replace(/[^a-z]/gi,'').toUpperCase();save();if(el.value){const nx=ins.slice(i+1).find(x=>!x.readOnly);nx&&nx.focus()}});
    el.addEventListener('keydown',e=>{if(e.key==='Backspace'&&!el.value){const pv=ins.slice(0,i).reverse().find(x=>!x.readOnly);if(pv){pv.value='';pv.focus();save();e.preventDefault()}}
      if(e.key==='Enter')act('check');if(e.key==='ArrowLeft'&&ins[i-1])ins[i-1].focus();if(e.key==='ArrowRight'&&ins[i+1])ins[i+1].focus()})});
  function save(){st.g=ins.map(x=>x.value||' ').join('');localStorage.setItem(key,JSON.stringify(st))}
  function finish(won){st.done=true;st.won=won;save();ins.forEach((x,i)=>{x.value=ans[i];x.readOnly=true;x.classList.add(won?'ok':'rv')});
    const s=st.h+st.r.length,d=s-par;
    box.querySelector('.cxmsg').innerHTML=won?`solved${s?` with ${s} help${s>1?'s':''}`:' with no help'}. ${d<0?`${-d} under par.`:d==0?'par.':`${d} over par.`}`:'revealed. there\'s always tomorrow.';
    box.querySelector('.cxmsg').classList.toggle('win',won);
    const nx=(()=>{for(let k=1;k<=ALL.length;k++){const j=(idx+k)%ALL.length;if(!solved(j))return j+1}return null})();
    box.querySelector('.cxdone').innerHTML=(c.explanation?`<p class="b"><span class="mute">how it works:</span> ${c.explanation.replace(/[<>]/g,'')}</p>`:'')
      +(nx?`<p><a href="#cryptic/${nx}">try another cryptic →</a></p>`:'<p class="mute">that\'s all the cryptics for now. more soon.</p>')+playAnother();}
  function act(a){if(st.done&&a!=='hint')return;
    if(a==='check'){const g=ins.map(x=>x.value).join('');if(g.length<ans.length){box.querySelector('.cxmsg').textContent='fill in every box first.';return}
      if(g===ans)finish(true);else{box.querySelector('.cells').classList.remove('no');void box.offsetWidth;box.querySelector('.cells').classList.add('no');box.querySelector('.cxmsg').textContent='not quite.'}}
    if(a==='hint'&&st.h<hints.length){st.h++;save();cryptic(n)}
    if(a==='letter'){const i=ins.findIndex((x,i)=>!st.r.includes(i)&&x.value!==ans[i]);if(i<0)return act('check');st.r.push(i);save();cryptic(n)}
    if(a==='give'&&confirm('show the answer?'))finish(false)}
  box.querySelectorAll('.cxbtn a').forEach(x=>x.onclick=e=>{e.preventDefault();act(x.dataset.a)});
  if(st.done)finish(st.won);else{const f=ins.find(x=>!x.value&&!x.readOnly);f&&!phone()&&f.focus()}
}
document.addEventListener('click',e=>{if(!e.target.closest('.hide'))document.querySelectorAll('.letter .hide.shown').forEach(h=>h.classList.remove('shown'))});

// "play a game": go to the first game not done yet; once everything is done, take turns
function cxAllDone(){return CX.length&&CX.every((c,j)=>(JSON.parse(localStorage.getItem('cx-'+(j+1))||'{}')).done)}
function nextGame(){const games=[['circle',()=>localStorage.getItem('circle-best')],...(CX.length?[['cryptic',cxAllDone]]:[])];
  const open=games.find(g=>!g[1]());if(open)return open[0];
  const last=localStorage.getItem('last-game'),i=games.findIndex(g=>g[0]===last);return games[(i+1)%games.length][0]}
function playAnother(){return `<p class="another"><a href="#game">play another game →</a></p>`}

// draw a perfect circle: score = how evenly every point sits from the center
function circleGame(){
  const box=note.querySelector('.circ');if(!box)return;localStorage.setItem('last-game','circle');
  const best=+localStorage.getItem('circle-best')||0;
  box.innerHTML=`<p class="mute">draw a circle around the dot in one stroke.${best?` your best: ${best.toFixed(1)}%`:''}</p><div class="cv"><canvas></canvas><div class="score"></div></div><div class="after"></div>`;
  const wrap=box.querySelector('.cv'),cv=wrap.querySelector('canvas'),out=wrap.querySelector('.score'),after=box.querySelector('.after'),x=cv.getContext('2d');
  const dpr=devicePixelRatio||1;let W,H,cx,cy,pts=[],drawing=false,doneDraw=false;
  function size(){W=wrap.clientWidth;H=Math.min(W,window.innerHeight*0.62);cv.width=W*dpr;cv.height=H*dpr;cv.style.height=H+'px';x.setTransform(dpr,0,0,dpr,0,0);cx=W/2;cy=H/2;paint()}
  function hue(err){return `hsl(${Math.max(0,120-err*600)},85%,58%)`}
  function stats(){if(pts.length<8)return null;const r=pts.map(p=>Math.hypot(p.x-cx,p.y-cy)),m=r.reduce((a,b)=>a+b,0)/r.length;
    const dev=Math.sqrt(r.reduce((a,b)=>a+(b-m)**2,0)/r.length)/m;let ang=0;
    for(let i=1;i<pts.length;i++){let d=Math.atan2(pts[i].y-cy,pts[i].x-cx)-Math.atan2(pts[i-1].y-cy,pts[i-1].x-cx);if(d>Math.PI)d-=2*Math.PI;if(d<-Math.PI)d+=2*Math.PI;ang+=d}
    return {m,dev,turn:Math.abs(ang)/(2*Math.PI),score:Math.max(0,100*(1-dev*4))}}
  function paint(){x.clearRect(0,0,W,H);x.fillStyle='#ededea';x.beginPath();x.arc(cx,cy,3,0,7);x.fill();
    const s=stats();x.lineWidth=4;x.lineCap='round';
    for(let i=1;i<pts.length;i++){const r=Math.hypot(pts[i].x-cx,pts[i].y-cy);x.strokeStyle=s?hue(Math.abs(r-s.m)/s.m):'#ededea';x.beginPath();x.moveTo(pts[i-1].x,pts[i-1].y);x.lineTo(pts[i].x,pts[i].y);x.stroke()}
    if(s&&!doneDraw)out.textContent=s.score.toFixed(1)+'%'}
  function pos(e){const r=cv.getBoundingClientRect(),t=e.touches?e.touches[0]:e;return{x:t.clientX-r.left,y:t.clientY-r.top}}
  function start(e){e.preventDefault();pts=[pos(e)];drawing=true;doneDraw=false;out.textContent='';out.className='score';after.innerHTML='';paint()}
  function move(e){if(!drawing)return;e.preventDefault();const p=pos(e),l=pts[pts.length-1];if(Math.hypot(p.x-l.x,p.y-l.y)>2){pts.push(p);paint();const s=stats();if(s&&s.turn>=1.02)end()}}
  function end(){if(!drawing)return;drawing=false;doneDraw=true;const s=stats();
    let msg;if(!s||s.m<30)msg='too small. draw a bigger circle.';else if(s.turn<0.9)msg='keep going all the way around.';else if(Math.hypot(pts[0].x-cx,pts[0].y-cy)<5)msg='start from the edge, not the dot.';
    if(msg){out.textContent='';after.innerHTML=`<p class="mute">${msg} try again.</p>`;return}
    const sc=s.score,nb=sc>best;if(nb)localStorage.setItem('circle-best',sc.toFixed(1));
    out.textContent=sc.toFixed(1)+'%';out.className='score big';
    after.innerHTML=`<p><a class="again">draw again</a></p>${playAnother()}`;
    after.querySelector('.again').onclick=ev=>{ev.preventDefault();pts=[];out.textContent='';after.innerHTML='';paint()}}
  cv.addEventListener('mousedown',start);addEventListener('mousemove',move);addEventListener('mouseup',end);
  cv.addEventListener('touchstart',start,{passive:false});cv.addEventListener('touchmove',move,{passive:false});cv.addEventListener('touchend',end);
  size();addEventListener('resize',size);
}

// guess the angle: five rounds, type how many degrees between the two lines
function angleGame(){
  const box=note.querySelector('.ang');if(!box)return;localStorage.setItem('last-game','angle');
  const best=localStorage.getItem('angle-best');let round=0,errs=[],cur;
  box.innerHTML=`<p class="mute">five rounds. how many degrees between the two lines?${best!==null?` your best: off by ${(+best).toFixed(1)}° on average`:''}</p>
    <div class="cv"><canvas></canvas></div>
    <form class="ag"><input type="number" inputmode="numeric" min="0" max="360" placeholder="degrees" required><button>guess</button><span class="mute rd"></span></form><div class="after"></div>`;
  const wrap=box.querySelector('.cv'),cv=wrap.querySelector('canvas'),x=cv.getContext('2d'),f=box.querySelector('form'),inp=f.querySelector('input'),rd=f.querySelector('.rd'),after=box.querySelector('.after');
  const dpr=devicePixelRatio||1;let W,H;
  function size(){W=wrap.clientWidth;H=Math.min(W*0.7,window.innerHeight*0.5);cv.width=W*dpr;cv.height=H*dpr;cv.style.height=H+'px';x.setTransform(dpr,0,0,dpr,0,0);draw()}
  function line(a,len,col,w){x.strokeStyle=col;x.lineWidth=w;x.lineCap='round';x.beginPath();x.moveTo(W/2,H/2);x.lineTo(W/2+len*Math.cos(a),H/2-len*Math.sin(a));x.stroke()}
  function draw(guess){if(!cur)return;x.clearRect(0,0,W,H);const L=Math.min(W,H)*0.42,r=cur.rot*Math.PI/180;
    line(r,L,'#ededea',3);line(r+cur.a*Math.PI/180,L,'#ededea',3);
    if(guess!=null){line(r+guess*Math.PI/180,L*0.92,'#6f7bff',2);x.strokeStyle='rgba(237,237,234,.35)';x.lineWidth=1;x.beginPath();x.arc(W/2,H/2,L*0.22,-r,-(r+cur.a*Math.PI/180),true);x.stroke()}
    x.fillStyle='#ededea';x.beginPath();x.arc(W/2,H/2,3,0,7);x.fill()}
  function next(){round++;cur={a:5+Math.floor(Math.random()*171),rot:Math.floor(Math.random()*360)};rd.textContent=`round ${round} of 5`;inp.value='';inp.disabled=false;f.querySelector('button').textContent='guess';draw();if(!phone())inp.focus()}
  f.onsubmit=e=>{e.preventDefault();
    if(inp.disabled){if(round<5)return next();return}
    const g=+inp.value;if(isNaN(g))return;const err=Math.abs(g-cur.a);errs.push(err);inp.disabled=true;draw(g);
    rd.textContent=`it was ${cur.a}°. off by ${err}°.`;
    if(round<5){f.querySelector('button').textContent='next →';f.querySelector('button').focus()}
    else{const avg=errs.reduce((a,b)=>a+b,0)/errs.length,nb=best===null||avg<+best;if(nb)localStorage.setItem('angle-best',avg.toFixed(1));
      f.querySelector('button').style.display='none';
      const word=avg<=2?'a protractor in human form.':avg<=5?'sharp eye.':avg<=10?'pretty good.':avg<=20?'not bad.':'geometry is hard.';
      after.innerHTML=`<p>off by ${avg.toFixed(1)}° on average. ${word}${nb&&best!==null?' new best.':''} <a class="again">play again</a></p>${playAnother()}`;
      after.querySelector('.again').onclick=ev=>{ev.preventDefault();angleGame()}}};
  size();addEventListener('resize',size);next();
}
