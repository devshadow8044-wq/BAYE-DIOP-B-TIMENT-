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


/* badge fixé en haut du site : compteur rouge des messages de l'admin (non lus) */
const ANN_KEY='dpo_ann_state';
const annState=()=>{try{return JSON.parse(localStorage.getItem(ANN_KEY))||{last:'',unread:0,msgs:[]}}catch{return{last:'',unread:0,msgs:[]}}};
const annSave=st=>{try{localStorage.setItem(ANN_KEY,JSON.stringify(st))}catch{}};
function annBadgeInit(){
  if(document.getElementById('pp-ann'))return;
  const st=document.createElement('style');
  st.textContent='#pp-ann{position:fixed;top:calc(10px + env(safe-area-inset-top));right:14px;z-index:80;font-family:Manrope,system-ui,sans-serif}'
    +'#pp-ann .pa-btn{position:relative;width:44px;height:44px;border-radius:50%;border:1px solid rgba(167,139,250,.55);background:rgba(20,12,50,.94);color:#ece9ff;display:grid;place-items:center;cursor:pointer;box-shadow:0 8px 24px rgba(60,30,160,.5)}'
    +'#pp-ann .pa-btn svg{width:20px;height:20px;fill:none;stroke:#ece9ff;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}'
    +'#pp-ann .pa-n{position:absolute;top:-4px;right:-4px;min-width:22px;height:22px;padding:0 6px;border-radius:999px;background:#ef4444;color:#fff;font:800 12px Manrope,sans-serif;display:grid;place-items:center;box-shadow:0 0 12px rgba(239,68,68,.7);border:2px solid #05030f}'
    +'#pp-ann .pa-n[hidden]{display:none}'
    +'#pp-ann .pa-list{display:none;position:absolute;right:0;top:52px;width:min(86vw,340px);max-height:60vh;overflow:auto;padding:12px;border-radius:20px;background:rgba(20,12,50,.97);border:1px solid rgba(167,139,250,.45);box-shadow:0 14px 40px rgba(60,30,160,.55)}'
    +'#pp-ann.open .pa-list{display:block}'
    +'#pp-ann .pa-item{padding:10px 12px;border-radius:14px;background:rgba(124,58,237,.12);color:#ece9ff;font-size:13.5px;line-height:1.45;white-space:pre-wrap;margin-bottom:8px}'
    +'#pp-ann .pa-h{font:700 11.5px Manrope,sans-serif;letter-spacing:.06em;text-transform:uppercase;color:#d9a9ff;margin:2px 4px 10px}'
    +'#pp-ann .pa-empty{color:#9a93c4;font-size:13px;text-align:center;padding:12px}';
  document.head.appendChild(st);
  const w=document.createElement('div');w.id='pp-ann';
  w.innerHTML='<button class="pa-btn" type="button" aria-label="Messages"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9a6 6 0 0 1 12 0c0 6 2 7 2 7H4s2-1 2-7"/><path d="M10 20a2 2 0 0 0 4 0"/></svg><span class="pa-n" hidden>0</span></button><div class="pa-list"><div class="pa-h">Messages de l’équipe</div><div class="pa-body"></div></div>';
  document.body.appendChild(w);
  w.querySelector('.pa-btn').addEventListener('click',()=>{
    const open=!w.classList.contains('open');
    w.classList.toggle('open',open);
    if(!open){const st2=annState();st2.unread=0;annSave(st2);annRender()}
    else{const st2=annState();st2.unread=0;annSave(st2);annRender()}
  });
  annRender();
}
function annRender(){
  const w=document.getElementById('pp-ann');if(!w)return;
  const st=annState();
  const n=w.querySelector('.pa-n');
  n.hidden=!st.unread;n.textContent=st.unread;
  const body=w.querySelector('.pa-body');body.replaceChildren();
  if(!st.msgs.length){const e=document.createElement('div');e.className='pa-empty';e.textContent='Aucun message pour le moment.';body.appendChild(e);return}
  st.msgs.slice().reverse().forEach(t=>{const d=document.createElement('div');d.className='pa-item';d.textContent=t;body.appendChild(d)});
}
function annNew(a){
  annBadgeInit();
  const st=annState();
  if(a.id===st.last)return;
  st.last=a.id;st.msgs=(st.msgs||[]).concat([a.text]).slice(-20);st.unread=(st.unread||0)+1;
  annSave(st);annRender();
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
    annNew(a);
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
