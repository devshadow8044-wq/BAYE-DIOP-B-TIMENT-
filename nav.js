/* MR PAPINO OTP — barre du bas (4 boutons) + bouton Dépôt sur l'Accueil.
   À ajouter dans accueil.html, numero.html, service.html, compte.html (et depot.html) :
       <script src="nav.js"></script>        ← juste avant </body>
   Rien d'autre n'est modifié. Sur index.html (connexion) la barre n'apparaît jamais. */
(function(){
  var page=(location.pathname.split('/').pop()||'index.html').toLowerCase();
  if(page===''||page==='index.html'||page==='index')return;          /* pas de barre avant la connexion */
  if(document.getElementById('pp-nav'))return;

  var ITEMS=[
    {id:'accueil',label:'Accueil',href:'accueil.html',icon:'icons/accueil.png',pages:['accueil.html','depot.html']},
    {id:'numero', label:'Numéro', href:'numero.html', icon:'icons/numero.png', pages:['numero.html']},
    {id:'service',label:'Service',href:'service.html',icon:'icons/service.png',pages:['service.html']},
    {id:'compte', label:'Compte', href:'compte.html', icon:'icons/compte.png', pages:['compte.html']}
  ];

  var css=''
  +'#pp-nav{position:fixed;left:0;right:0;bottom:0;z-index:50;display:flex;justify-content:center;pointer-events:none;'
  +'padding:0 12px max(10px,env(safe-area-inset-bottom))}'
  +'#pp-nav .pp-bar{pointer-events:auto;width:100%;max-width:430px;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));'
  +'background:rgba(11,7,32,.88);border:1px solid rgba(139,92,246,.42);border-radius:26px;padding:6px;'
  +'-webkit-backdrop-filter:blur(18px);backdrop-filter:blur(18px);box-shadow:0 10px 40px rgba(60,30,160,.45),0 0 30px rgba(124,58,237,.18)}'
  +'#pp-nav a{position:relative;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;gap:4px;height:62px;padding:0 0 8px;'
  +'border-radius:20px;color:#9a93c4;text-decoration:none;font:600 11.5px/1 Manrope,system-ui,sans-serif;letter-spacing:.01em;'
  +'-webkit-tap-highlight-color:transparent;transition:color .2s,background .2s,transform .15s}'
  +'#pp-nav a:active{transform:scale(.96)}'
  +'#pp-nav i{display:block;width:28px;height:28px;flex:none;background:currentColor;'
  +'-webkit-mask:var(--ic) center/contain no-repeat;mask:var(--ic) center/contain no-repeat;transition:filter .2s,transform .2s}'
  +'#pp-nav a[aria-current=page]{color:#d9a9ff;background:rgba(124,58,237,.2)}'
  +'#pp-nav a[aria-current=page] i{filter:drop-shadow(0 0 7px rgba(167,139,250,.9));transform:translateY(-1px)}'
  +'#pp-nav a[aria-current=page]::before{content:"";position:absolute;top:0;left:50%;width:26px;height:3px;margin-left:-13px;border-radius:0 0 4px 4px;'
  +'background:linear-gradient(90deg,#7c3aed,#3b82f6);box-shadow:0 0 12px rgba(124,58,237,.9)}'
  +'#pp-nav a:focus-visible{outline:2px solid #d9a9ff;outline-offset:1px}'
  +'body{padding-bottom:calc(96px + env(safe-area-inset-bottom))!important}'
  +'.pp-depot{display:flex;align-items:center;justify-content:center;gap:12px;width:100%;box-sizing:border-box;height:58px;margin:14px 0;border:0;border-radius:999px;'
  +'color:#fff;text-decoration:none;font:800 17px Sora,Manrope,system-ui,sans-serif;cursor:pointer;-webkit-tap-highlight-color:transparent;'
  +'background:linear-gradient(135deg,#7c3aed,#4f46e5 58%,#3b82f6);box-shadow:0 0 30px rgba(124,58,237,.55),inset 0 1px 0 rgba(255,255,255,.28);'
  +'transition:transform .15s,box-shadow .2s}'
  +'.pp-depot:hover{box-shadow:0 0 44px rgba(124,58,237,.85),inset 0 1px 0 rgba(255,255,255,.28)}'
  +'.pp-depot:active{transform:scale(.98)}'
  +'.pp-depot i{display:block;width:34px;height:34px;flex:none;background:#fff;-webkit-mask:url(icons/depot.png) center/contain no-repeat;mask:url(icons/depot.png) center/contain no-repeat}'
  +'.pp-depot:focus-visible{outline:2px solid #d9a9ff;outline-offset:2px}';

  function build(){
    var st=document.createElement('style');st.textContent=css;document.head.appendChild(st);

    /* barre du bas */
    var nav=document.createElement('nav');nav.id='pp-nav';nav.setAttribute('aria-label','Navigation principale');
    var bar=document.createElement('div');bar.className='pp-bar';
    ITEMS.forEach(function(it){
      var a=document.createElement('a');a.href=it.href;a.setAttribute('aria-label',it.label);
      if(it.pages.indexOf(page)>-1)a.setAttribute('aria-current','page');
      var i=document.createElement('i');i.style.setProperty('--ic','url('+it.icon+')');i.setAttribute('aria-hidden','true');
      var s=document.createElement('span');s.textContent=it.label;
      a.appendChild(i);a.appendChild(s);bar.appendChild(a);
    });
    nav.appendChild(bar);document.body.appendChild(nav);

    /* bouton Dépôt : seulement sur l'Accueil, juste sous le solde */
    if(page==='accueil.html'&&!document.getElementById('pp-depot')){
      var d=document.createElement('a');d.id='pp-depot';d.className='pp-depot';d.href='depot.html';d.setAttribute('aria-label','Déposer de l\u2019argent');
      d.innerHTML='<i aria-hidden="true"></i><span>Déposer</span>';
      var anchor=document.querySelector('#solde,[data-solde],.solde,#balance,.balance,.balance-card,.solde-card');
      if(anchor){anchor.insertAdjacentElement('afterend',d)}
      else{
        var host=document.querySelector('main')||document.body;
        var first=host.querySelector('.card,section,div');
        if(first&&first.parentNode===host)first.insertAdjacentElement('afterend',d);else host.insertBefore(d,host.firstChild);
      }
    }
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',build);else build();
})();
