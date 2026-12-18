/* After Hours: the spice meter. Self-contained. Introduced in the text with La Kayla; permanent after that.
   window.ahSpice = {level, max:5, shown, show(), raise(n)}  (plus reset(), sealed(wish), phoneDown(), talk(), tip()). Levels move in halves of the five steps. */
(function(){
 if(window.ahSpice)return;
 const MAX=5,LINE='Your spice. It rises with what you choose.';
 const isCalm=()=>{try{return typeof calm!=='undefined'?!!calm:matchMedia('(prefers-reduced-motion: reduce)').matches}catch(e){return false}};
 /* sound goes through the site's own synthesized helpers (tone, hiss); they already respect the sound control */
 const snd={
  arrive:q=>{try{if(typeof tone!=='function')return;const g=q?.014:.032;tone(523,.55,g,'sine',523);tone(784,.7,g,'sine',784,.09);if(!q&&typeof hiss==='function')hiss(.4,.04,3800)}catch(e){}},
  step:n=>{try{if(typeof tone!=='function')return;tone(587*Math.pow(1.122,n),.45,.03,'sine',587*Math.pow(1.122,n)*1.01);tone(880*Math.pow(1.122,n),.5,.018,'sine',880*Math.pow(1.122,n),.07)}catch(e){}}
 };
 const S={level:0,max:MAX,shown:false};
 let root,btn,pips,tip,tipT,mo;
 const build=()=>{
  if(root)return;const stage=document.getElementById('stage')||document.body;
  root=document.createElement('div');root.id='ah-spice';root.hidden=true;
  root.innerHTML='<button type="button" class="ahs-b"><svg class="ahs-f" viewBox="0 0 14 18" aria-hidden="true"><path d="M7 1C7.500 5 12 6.500 12 11.500A5 5 0 0 1 2 11.500C2 9 3.500 8 4.200 6.200 5.600 7 6 4.500 7 1z"/></svg><span class="ahs-v" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span></button><p class="ahs-tip" role="status" aria-live="polite"></p>';
  stage.append(root);btn=root.firstChild;pips=[...root.querySelectorAll('.ahs-v i')];tip=root.lastChild;
  btn.addEventListener('click',e=>{if(e.detail)btn.blur();S.tip()});
  btn.addEventListener('animationend',e=>{if(e.target===btn)root.classList.remove('rise')});
  /* dimmed while a film plays: the film's own pause control is on screen only then */
  const p=document.getElementById('pause'),sync=()=>root.classList.toggle('film',!!p&&!p.hidden);
  if(p){mo=new MutationObserver(sync);mo.observe(p,{attributes:true,attributeFilter:['hidden']});sync()}
  addEventListener('resize',()=>place());
 };
 /* on the phone, the corner is taken by its status bar: sit in the header row between the back arrow and her photo, then rise to the corner when the phone goes down */
 const place=leaving=>{
  if(!root)return;const ph=document.getElementById('phone'),who=ph&&ph.querySelector('.who'),stage=document.getElementById('stage')||document.body;
  if(!ph||!who||leaving||!ph.isConnected){root.style.removeProperty('--ahs-x');root.style.removeProperty('--ahs-y');root.classList.remove('inphone','compact');return}
  const s=stage.getBoundingClientRect(),w=who.getBoundingClientRect(),img=who.querySelector('img'),back=who.querySelector('svg');
  if(!img||!back||!w.height)return;const b=back.getBoundingClientRect(),i=img.getBoundingClientRect();
  root.classList.add('inphone');const x=b.right-s.left+8,avail=i.left-b.right-10;root.classList.toggle('compact',avail<132);
  root.style.setProperty('--ahs-x',Math.round(x)+'px');root.style.setProperty('--ahs-y',Math.round(w.top-s.top+(w.height-44)/2)+'px');
 };
 const paint=(from)=>{
  if(!root)return;pips.forEach((p,i)=>{const v=Math.max(0,Math.min(1,S.level-i));p.classList.toggle('on',v>=1);p.classList.toggle('half',v>=.5&&v<1);if(i+1>from&&v>0&&S.level>from&&!isCalm()){p.classList.remove('pop');void p.offsetWidth;p.classList.add('pop')}});
  root.classList.toggle('lit',S.level>0);root.classList.toggle('quiet',S.level<=.5);root.classList.toggle('calm',isCalm());
  btn.setAttribute('aria-label',`Spice, ${S.level} of ${MAX}. ${LINE}`);
 };
 /* o.quiet: arrives with only an ember (no flare). o.big: the bigger flare, for the open door */
 S.show=function(o){
  build();place();if(S.shown)return S;o=o||{};S.shown=true;root.hidden=false;paint(0);
  const q=!!o.quiet;root.classList.remove('rise','flare','ahs-big');root.classList.toggle('quiet',q||S.level<=.5);
  if(!isCalm()){void root.offsetWidth;root.classList.add('rise');if(!q)root.classList.add('flare');if(o.big)root.classList.add('ahs-big')}
  snd.arrive(q);return S;
 };
 S.raise=function(n){
  n=n==null?1:n;if(n<=0)return S;const was=S.level;
  if(!S.shown){S.level=Math.min(MAX,was+n);S.show({quiet:S.level<=.5,big:S.level>=1.5});paint(was);return S}
  S.level=Math.min(MAX,was+n);if(S.level>was){paint(was);if(!isCalm()){root.classList.remove('flare');void root.offsetWidth;root.classList.add('flare')}snd.step(S.level)}
  return S;
 };
 S.reset=function(){S.level=0;S.shown=false;clearTimeout(tipT);if(root){place(true);root.hidden=true;root.classList.remove('rise','flare','ahs-big','lit','quiet');tip.classList.remove('on');paint(0)}return S};
 S.tip=function(){build();tip.textContent=LINE;tip.classList.add('on');clearTimeout(tipT);tipT=setTimeout(()=>tip.classList.remove('on'),3000);return S};
 /* the phone goes down: every player has the meter from here on, even if she was coy twice */
 S.phoneDown=function(){if(!S.shown)S.show({quiet:true});place(true);return S};
 /* sealing a wish of heat 3 or more adds half a step: a slow build */
 S.sealed=function(w){if(w&&w.heat>=3)S.raise(.5);return S};
 /* La Kayla's one line, then three ways to answer. h = the text exchange's own helpers: them, pick, type.
    Joke it off: an ember (0.5). Own it: one step (1). Leave the door open: one and a half (1.5). Never more from here. */
 S.LINE='And don’t act brand new. You ain’t had none in a while 👀';
 S.WAYS=[
  {say:'Girl BYE 😂 I’m going for the free champagne',up:.5,reply:'Mm-hm. Champagne ain’t never kept nobody warm 🙄'},
  {say:'...okay. It has been a while 😩',up:1,reply:'I KNOW it has. That’s why you’re going 🔥'},
  {say:'You never know what tonight holds 😏',up:1.5,reply:'THERE she is 🔥🔥 Wear the dress.'}
 ];
 S.talk=async function(h){
  await h.them(S.LINE);const i=await h.pick(S.WAYS.map(w=>w.say));const w=S.WAYS[i];await h.type(w.say);
  S.raise(w.up);await h.them(w.reply);
 };
 window.ahSpice=S;
})();
