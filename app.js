/* DEV PAPINO OTP – app.js
   Messages centrés (succès, erreur, info) avec sons. Partagé par toutes les pages.
   Usage : DPO.success('Titre','Texte')  DPO.error('Titre','Texte')  DPO.info('Titre','Texte')
   Chaque appel renvoie une promesse résolue à la fermeture du message. */
(()=>{
const css=`
.dpo-ov{position:fixed;inset:0;z-index:9999;display:grid;place-items:center;padding:20px;background:rgba(3,2,12,.7);
  backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);opacity:0;transition:opacity .22s}
.dpo-ov.on{opacity:1}
.dpo-success{--c:#6ee7b7;--g:110,231,183}
.dpo-error{--c:#ff7b9c;--g:255,123,156}
.dpo-info{--c:#d9a9ff;--g:167,139,250}
.dpo-box{position:relative;width:100%;max-width:340px;text-align:center;overflow:hidden;font-family:Manrope,system-ui,sans-serif;
  background:linear-gradient(180deg,rgba(32,19,74,.97),rgba(11,7,32,.98));border:1px solid rgba(var(--g),.55);border-radius:30px;padding:32px 24px 24px;
  box-shadow:0 0 0 1px rgba(79,70,229,.22),0 26px 80px rgba(0,0,0,.65),0 0 80px rgba(var(--g),.32);
  transform:scale(.86) translateY(16px);transition:transform .36s cubic-bezier(.2,1.4,.4,1)}
.dpo-ov.on .dpo-box{transform:none}
.dpo-ico{width:80px;height:80px;margin:0 auto 18px;border-radius:50%;display:grid;place-items:center;
  background:rgba(var(--g),.12);border:1.5px solid rgba(var(--g),.65);box-shadow:0 0 34px rgba(var(--g),.5),inset 0 0 20px rgba(var(--g),.22)}
.dpo-ico svg{width:40px;height:40px;fill:none;stroke:var(--c);stroke-width:2.5;stroke-linecap:round;stroke-linejoin:round}
.dpo-ico path{stroke-dasharray:60;stroke-dashoffset:60;animation:dpo-draw .5s .2s ease forwards}
.dpo-error .dpo-ico{animation:dpo-shake .46s .14s}
.dpo-box h2{font:800 22px/1.2 Sora,Manrope,sans-serif;color:#fff;letter-spacing:-.01em}
.dpo-box p{color:#b9b2e6;font-size:15px;line-height:1.5;margin:8px 0 0}
.dpo-ok{margin-top:22px;width:100%;height:50px;border:0;border-radius:999px;color:#fff;font:800 16px Sora,Manrope,sans-serif;cursor:pointer;
  background:linear-gradient(135deg,#7c3aed,#4f46e5 58%,#3b82f6);box-shadow:0 0 26px rgba(124,58,237,.6),inset 0 1px 0 rgba(255,255,255,.28);transition:transform .15s}
.dpo-ok:active{transform:scale(.97)}
.dpo-ok:focus-visible{outline:2px solid #d9a9ff;outline-offset:3px}
.dpo-bar{position:absolute;left:0;bottom:0;height:3px;width:100%;background:var(--c);box-shadow:0 0 12px var(--c);transform-origin:left;animation:dpo-bar linear forwards}
@keyframes dpo-draw{to{stroke-dashoffset:0}}
@keyframes dpo-bar{to{transform:scaleX(0)}}
@keyframes dpo-shake{20%{transform:translateX(-9px)}40%{transform:translateX(8px)}60%{transform:translateX(-5px)}80%{transform:translateX(3px)}}
@media (prefers-reduced-motion:reduce){.dpo-ov,.dpo-box{transition:none}.dpo-ico,.dpo-ico path,.dpo-bar{animation:none!important}.dpo-ico path{stroke-dashoffset:0}}
`;
const st=document.createElement('style');st.textContent=css;document.head.appendChild(st);

/* sons (Web Audio, aucun fichier à charger) */
let ac=null;
const muted=()=>{try{return localStorage.getItem('dpo_mute')==='1'}catch{return false}};
function tone(f,at,len,type,vol){
  const t=ac.currentTime+at,o=ac.createOscillator(),g=ac.createGain();
  o.type=type;o.frequency.setValueAtTime(f,t);
  g.gain.setValueAtTime(0.0001,t);g.gain.exponentialRampToValueAtTime(vol,t+.02);g.gain.exponentialRampToValueAtTime(0.0001,t+len);
  o.connect(g).connect(ac.destination);o.start(t);o.stop(t+len+.05);
}
function play(type){
  if(muted())return;
  try{
    ac=ac||new (window.AudioContext||window.webkitAudioContext)();
    if(ac.state==='suspended')ac.resume();
    if(type==='success'){tone(523.25,0,.3,'sine',.16);tone(659.25,.11,.3,'sine',.16);tone(783.99,.22,.5,'sine',.16)}
    else if(type==='error'){tone(220,0,.2,'square',.07);tone(165,.17,.34,'square',.07)}
    else if(type==='tap'){tone(660,0,.09,'sine',.07)}
    else{tone(784,0,.22,'triangle',.14);tone(988,.12,.3,'triangle',.12)}
  }catch{}
}

const ICON={
  success:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
  error:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/></svg>',
  info:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 11v6"/><path d="M12 7.6v.01"/></svg>'
};
let cur=null;

function notify(o){
  if(typeof o==='string')o={text:o};
  const type=ICON[o.type]?o.type:'info';
  if(cur)cur.close();
  return new Promise(resolve=>{
    const prev=document.activeElement;
    const ov=document.createElement('div');
    ov.className='dpo-ov dpo-'+type;ov.setAttribute('role','alertdialog');ov.setAttribute('aria-modal','true');
    const box=document.createElement('div');box.className='dpo-box';
    const ico=document.createElement('div');ico.className='dpo-ico';ico.innerHTML=ICON[type];
    const h=document.createElement('h2');h.id='dpo-t'+Date.now();h.textContent=o.title||({success:'C\u2019est fait',error:'Une erreur est survenue',info:'Information'})[type];
    ov.setAttribute('aria-labelledby',h.id);
    box.append(ico,h);
    if(o.text){const p=document.createElement('p');p.textContent=o.text;box.appendChild(p)}
    const btn=document.createElement('button');btn.type='button';btn.className='dpo-ok';btn.textContent=o.button||'OK';
    box.appendChild(btn);
    const dur=o.duration!=null?o.duration:(type==='success'?2800:0);
    if(dur>0){const bar=document.createElement('i');bar.className='dpo-bar';bar.style.animationDuration=dur+'ms';box.appendChild(bar)}
    ov.appendChild(box);document.body.appendChild(ov);

    let done=false,timer=0;
    const key=e=>{if(e.key==='Escape')close()};
    function close(){
      if(done)return;done=true;clearTimeout(timer);document.removeEventListener('keydown',key);
      ov.classList.remove('on');
      setTimeout(()=>{ov.remove();if(cur&&cur.ov===ov)cur=null;if(prev&&prev.focus)try{prev.focus()}catch{}resolve()},230);
    }
    cur={ov,close};
    btn.addEventListener('click',close);
    ov.addEventListener('click',e=>{if(e.target===ov)close()});
    document.addEventListener('keydown',key);
    if(dur>0)timer=setTimeout(close,dur);
    requestAnimationFrame(()=>{ov.classList.add('on');btn.focus({preventScroll:true})});
    if(o.sound!==false)play(type);
  });
}

window.DPO={
  notify,
  success:(title,text,o)=>notify({...o,type:'success',title,text}),
  error:(title,text,o)=>notify({...o,type:'error',title,text}),
  info:(title,text,o)=>notify({...o,type:'info',title,text}),
  tap:()=>play('tap'),
  sound:on=>{try{localStorage.setItem('dpo_mute',on?'0':'1')}catch{}}
};
})();

/* ───────── pages connectées : contrôle de connexion, données du client et barre à 4 boutons ─────────
   Actif seulement sur les pages avec <body data-page="accueil|acheter|depot|compte"> (pas sur index.html). */
(()=>{
const page=document.body&&document.body.dataset.page;
if(!page)return;

const CURRENCY='FCFA'; /* change la devise ici */
const FB='https://www.gstatic.com/firebasejs/13.5.1/';
const firebaseConfig={
  apiKey:"AIzaSyBfEHJyt52D-kAfNxs1p9556O7JGjbJogI",
  authDomain:"papino-otp.firebaseapp.com",
  projectId:"papino-otp",
  storageBucket:"papino-otp.firebasestorage.app",
  messagingSenderId:"154074482013",
  appId:"1:154074482013:web:c01d85afce932cab0994b4"
};
DPO.currency=CURRENCY;
DPO.fmt=n=>new Intl.NumberFormat('fr-FR').format(Number(n)||0)+' '+CURRENCY;
DPO.count=(el,to,ms=900)=>{
  const t0=performance.now(),end=Number(to)||0;
  const step=t=>{const k=Math.min(1,(t-t0)/ms),v=Math.round(end*(1-Math.pow(1-k,3)));el.textContent=DPO.fmt(v);if(k<1)requestAnimationFrame(step)};
  requestAnimationFrame(step);
};

/* connexion + profil */
DPO.ready=(async()=>{
  let A,F,fa;
  try{
    [fa,A,F]=await Promise.all([import(FB+'firebase-app.js'),import(FB+'firebase-auth.js'),import(FB+'firebase-firestore.js')]);
  }catch{
    DPO.error('Chargement impossible','Vérifie ta connexion internet puis recharge la page.');
    return {user:null,profile:null,failed:true};
  }
  const app=fa.initializeApp(firebaseConfig),auth=A.getAuth(app),db=F.getFirestore(app);
  const user=await new Promise(r=>{const off=A.onAuthStateChanged(auth,u=>{off();r(u)})});
  if(!user){location.replace('index.html');return new Promise(()=>{})}
  let profile=null,read=false;
  try{const snap=await F.getDoc(F.doc(db,'users',user.uid));read=true;profile=snap.exists()?snap.data():null}catch(e){console.error(e)}
  if(read&&!profile){location.replace('index.html');return new Promise(()=>{})}
  if(!profile)profile={username:(user.email||'client').split('@')[0],email:user.email,balance:0};
  DPO.user=user;DPO.profile=profile;DPO.auth=auth;DPO.db=db;DPO.fb={A,F};
  DPO.logout=async()=>{try{await A.signOut(auth)}catch{}location.replace('index.html')};
  return {user,profile};
})();


/* petite bulle de notification au-dessus de la barre du bas (annonces de l'admin) */
function showBubble(a){
  let b=document.getElementById('pp-bubble');
  if(!b){
    const st=document.createElement('style');
    st.textContent='#pp-bubble{position:fixed;left:50%;transform:translateX(-50%);bottom:calc(92px + env(safe-area-inset-bottom));z-index:70;width:min(calc(100% - 32px),420px);font-family:Manrope,system-ui,sans-serif;animation:ppIn .35s cubic-bezier(.2,.9,.3,1) both}'
      +'#pp-bubble .pb-pill{display:flex;align-items:center;gap:10px;padding:10px 12px 10px 10px;border-radius:999px;background:rgba(20,12,50,.94);border:1px solid rgba(167,139,250,.55);box-shadow:0 10px 30px rgba(60,30,160,.5),0 0 20px rgba(124,58,237,.25);color:#ece9ff;cursor:pointer}'
      +'#pp-bubble .pb-ic{width:30px;height:30px;border-radius:50%;flex:none;display:grid;place-items:center;background:linear-gradient(135deg,#7c3aed,#4f46e5);box-shadow:0 0 12px rgba(124,58,237,.6);position:relative}'
      +'#pp-bubble .pb-ic::after{content:"";position:absolute;top:-2px;right:-2px;width:9px;height:9px;border-radius:50%;background:#6ee7b7;box-shadow:0 0 8px #6ee7b7;animation:ppBlink 1.2s infinite}'
      +'#pp-bubble .pb-ic svg{width:16px;height:16px;fill:none;stroke:#fff;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}'
      +'#pp-bubble .pb-t{flex:1;min-width:0;font-size:13px;line-height:1.3;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'
      +'#pp-bubble .pb-t b{display:block;font-size:11.5px;color:#d9a9ff;letter-spacing:.04em;text-transform:uppercase}'
      +'#pp-bubble .pb-x{width:28px;height:28px;border:0;border-radius:50%;background:rgba(255,255,255,.08);color:#ece9ff;font-size:16px;cursor:pointer;flex:none}'
      +'#pp-bubble .pb-full{display:none;margin-top:8px;padding:14px 16px;border-radius:20px;background:rgba(20,12,50,.97);border:1px solid rgba(167,139,250,.45);color:#ece9ff;font-size:14px;line-height:1.5;white-space:pre-wrap;box-shadow:0 10px 30px rgba(60,30,160,.5)}'
      +'#pp-bubble.open .pb-full{display:block}'
      +'@keyframes ppIn{from{opacity:0;transform:translate(-50%,12px)}to{opacity:1;transform:translate(-50%,0)}}'
      +'@keyframes ppBlink{0%,100%{opacity:1}50%{opacity:.2}}'
      +'@media (prefers-reduced-motion:reduce){#pp-bubble,#pp-bubble .pb-ic::after{animation:none}}';
    document.head.appendChild(st);
    b=document.createElement('div');b.id='pp-bubble';b.hidden=true;
    b.innerHTML='<div class="pb-pill" role="button" tabindex="0"><span class="pb-ic"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9a6 6 0 0 1 12 0c0 6 2 7 2 7H4s2-1 2-7"/><path d="M10 20a2 2 0 0 0 4 0"/></svg></span><span class="pb-t"><b>Annonce</b><span class="pb-txt"></span></span><button class="pb-x" type="button" aria-label="Fermer">×</button></div><div class="pb-full"></div>';
    document.body.appendChild(b);
    const pill=b.querySelector('.pb-pill');
    pill.addEventListener('click',e=>{if(e.target.closest('.pb-x'))return;b.classList.toggle('open')});
    b.querySelector('.pb-x').addEventListener('click',e=>{e.stopPropagation();b.hidden=true;b.classList.remove('open')});
  }
  b.querySelector('.pb-txt').textContent=a.text;
  b.querySelector('.pb-full').textContent=a.text;
  b.classList.remove('open');b.hidden=false;
  if(window.DPO&&DPO.tap)DPO.tap();
}
/* données en direct : solde du client, blocage et annonces envoyées depuis le bot Telegram */
DPO.watch=cb=>{(DPO._cbs=DPO._cbs||[]).push(cb);if(DPO.profile)cb(DPO.profile)};
DPO.ready.then(({user})=>{
  if(!user)return;
  const {F}=DPO.fb;let blockedShown=false;
  F.onSnapshot(F.doc(DPO.db,'users',user.uid),s=>{
    if(!s.exists())return;
    const prof=s.data();DPO.profile=prof;
    (DPO._cbs||[]).forEach(f=>{try{f(prof)}catch{}});
    if(prof.blocked&&!blockedShown){blockedShown=true;DPO.error('Compte bloqué','Contacte le support.',{duration:0}).then(()=>DPO.logout())}
  },()=>{});
  F.onSnapshot(F.doc(DPO.db,'announcements','current'),s=>{
    if(!s.exists())return;
    const a=s.data();if(!a.active||!a.text)return;
    let seen='';try{seen=localStorage.getItem('dpo_ann')}catch{}
    if(seen===a.id)return;
    try{localStorage.setItem('dpo_ann',a.id)}catch{}
    showBubble(a);
  },()=>{});
});

/* barre à 4 boutons */
const P={
  accueil:'<path d="M4 11l8-7 8 7"/><path d="M6 10v10h12V10"/>',
  acheter:'<circle cx="9" cy="20" r="1.5"/><circle cx="18" cy="20" r="1.5"/><path d="M3 4h2.5l2.2 11h10.6l1.7-8H6.4"/>',
  depot:'<path d="M4 7h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z"/><path d="M4 7l2-3h10"/><circle cx="16" cy="13.5" r="1.3"/>',
  compte:'<circle cx="12" cy="8" r="4"/><path d="M5 20v-1a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v1"/>'
};
const L={accueil:'Accueil',acheter:'Acheter',depot:'Dépôt',compte:'Compte'};
const buildBar=()=>{
  if(document.getElementById('pp-nav')||document.querySelector('script[src*="nav.js"]'))return; /* barre fournie par nav.js */
  const nav=document.createElement('nav');nav.className='bar';nav.setAttribute('aria-label','Navigation');
  nav.innerHTML=Object.keys(P).map(k=>
    `<a href="${k}.html"${k===page?' aria-current="page"':''}><svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${P[k]}</svg>${L[k]}</a>`).join('');
  nav.addEventListener('click',e=>{if(e.target.closest('a'))DPO.tap()});
  document.body.appendChild(nav);
};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',buildBar);else buildBar();
})();
